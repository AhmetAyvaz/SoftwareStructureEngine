/**
 * Popup Context and Display Component
 * Provides popup notification system across the application
 */
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Bell } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '@/services/api';
import type { PopupMetadata, PopupTriggerResponse } from '@/types';
import { useAuth } from './AuthContext';

interface ActivePopup {
  id: number;
  historyId: number;
  title: string;
  content: string;
  autoCloseSeconds: number;
  showCloseButton: boolean;
  startTime: number; // Timestamp when popup was created
}

interface PopupContextType {
  showPopup: (popup: PopupMetadata, variables?: Record<string, any>) => void;
  hidePopup: (historyId: number, markAsRead?: boolean) => void;
  activePopups: ActivePopup[];
}

const PopupContext = createContext<PopupContextType | null>(null);

export function usePopup() {
  const context = useContext(PopupContext);
  if (!context) {
    throw new Error('usePopup must be used within PopupProvider');
  }
  return context;
}

interface PopupProviderProps {
  children: React.ReactNode;
}

export function PopupProvider({ children }: PopupProviderProps) {
  const [activePopups, setActivePopups] = useState<ActivePopup[]>([]);
  const [shownHistoryIds, setShownHistoryIds] = useState<Set<number>>(new Set());
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();

  // Poll for new popup notifications created by backend triggers
  // Only fetch when user is authenticated
  const { data: notifications, error: notificationsError } = useQuery({
    queryKey: ['my-notifications'],
    queryFn: () => apiClient.getMyNotifications(),
    refetchInterval: 5000, // Poll every 5 seconds
    refetchIntervalInBackground: true,
    enabled: isAuthenticated, // Only run when user is logged in
  });

  // Log errors
  useEffect(() => {
    if (notificationsError) {
      console.error('[PopupContext] Error fetching notifications:', notificationsError);
    }
  }, [notificationsError]);

  // Auto-display new backend-created popups
  useEffect(() => {
    if (!notifications?.notifications) return;

    const newPopups = notifications.notifications.filter(
      (notif: any) =>
        notif.status === 'shown' &&
        !notif.is_read &&
        !shownHistoryIds.has(notif.id)
    );

    if (newPopups.length > 0) {
      newPopups.forEach((notif: any) => {
        const newPopup: ActivePopup = {
          id: notif.popup,
          historyId: notif.id,
          title: notif.popup_title,
          content: notif.rendered_content,
          autoCloseSeconds: 10, // Default 10 seconds if not specified
          showCloseButton: true,
          startTime: Date.now(), // Set start time when popup is created
        };

        setActivePopups((prev) => {
          // Check if popup is already active
          if (prev.some(p => p.historyId === newPopup.historyId)) {
            return prev;
          }
          return [...prev, newPopup];
        });

        setShownHistoryIds((prev) => new Set([...prev, notif.id]));
      });
    }
  }, [notifications, shownHistoryIds]);

  // Trigger popup mutation
  const triggerMutation = useMutation({
    mutationFn: ({ popupId, variables }: { popupId: number; variables?: Record<string, any> }) =>
      apiClient.triggerPopup(popupId, variables),
    onSuccess: (data: PopupTriggerResponse) => {
      const newPopup: ActivePopup = {
        id: data.popup_id,
        historyId: data.id,
        title: data.popup_title,
        content: data.rendered_content,
        autoCloseSeconds: data.auto_close_seconds,
        showCloseButton: data.show_close_button,
        startTime: Date.now(), // Set start time when popup is created
      };
      setActivePopups((prev) => [...prev, newPopup]);
      queryClient.invalidateQueries({ queryKey: ['my-notifications'] });
    },
  });

  // Close popup mutation
  const closeMutation = useMutation({
    mutationFn: (historyId: number) => apiClient.closePopup(historyId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-notifications'] });
    },
  });

  const showPopup = useCallback(
    (popup: PopupMetadata, variables?: Record<string, any>) => {
      triggerMutation.mutate({ popupId: popup.id, variables });
    },
    [] // mutation.mutate is stable in React Query v5
  );

  const hidePopup = useCallback(
    (historyId: number, markAsRead: boolean = false) => {
      setActivePopups((prev) => prev.filter((p) => p.historyId !== historyId));

      // Only close and mark as read if explicitly requested (manual close)
      if (markAsRead) {
        closeMutation.mutate(historyId);
      }
      // If markAsRead=false (auto-close), keep notification as unread in history
    },
    [] // mutation.mutate is stable in React Query v5
  );

  return (
    <PopupContext.Provider value={{ showPopup, hidePopup, activePopups }}>
      {children}
      <PopupDisplay activePopups={activePopups} onClose={hidePopup} />
    </PopupContext.Provider>
  );
}

interface PopupDisplayProps {
  activePopups: ActivePopup[];
  onClose: (historyId: number, markAsRead?: boolean) => void;
}

function PopupDisplay({ activePopups, onClose }: PopupDisplayProps) {
  return (
    <div className="fixed right-4 top-20 z-50 space-y-3 max-w-sm">
      <AnimatePresence>
        {activePopups.map((popup) => (
          <PopupItem key={popup.historyId} popup={popup} onClose={onClose} />
        ))}
      </AnimatePresence>
    </div>
  );
}

interface PopupItemProps {
  popup: ActivePopup;
  onClose: (historyId: number, markAsRead?: boolean) => void;
}

function PopupItem({ popup, onClose }: PopupItemProps) {
  const [progress, setProgress] = useState(100);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (popup.autoCloseSeconds <= 0 || isPaused) return;

    const duration = popup.autoCloseSeconds * 1000;
    const alreadyElapsed = Date.now() - popup.startTime;

    // If already past the close time, close immediately
    if (alreadyElapsed >= duration) {
      onClose(popup.historyId, false);
      return;
    }

    const interval = setInterval(() => {
      const elapsed = Date.now() - popup.startTime;
      const remaining = Math.max(0, 100 - (elapsed / duration) * 100);
      setProgress(remaining);

      if (remaining <= 0) {
        clearInterval(interval);
        // Auto-close: don't mark as read
        onClose(popup.historyId, false);
      }
    }, 50);

    return () => clearInterval(interval);
  }, [popup.startTime, popup.autoCloseSeconds, popup.historyId, onClose, isPaused]);

  return (
    <motion.div
      initial={{ opacity: 0, x: 300, scale: 0.8 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: 300, scale: 0.8 }}
      transition={{ type: 'spring', damping: 25, stiffness: 300 }}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="bg-white rounded-xl shadow-2xl border border-gray-200 overflow-hidden w-80"
    >
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-500 to-purple-600 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-white" />
          <span className="font-medium text-white text-sm">{popup.title}</span>
        </div>
        {popup.showCloseButton && (
          <button
            onClick={() => onClose(popup.historyId, true)} // Manual close: mark as read
            className="p-1 hover:bg-white/20 rounded transition-colors"
          >
            <X className="w-4 h-4 text-white" />
          </button>
        )}
      </div>

      {/* Content */}
      <div className="px-4 py-3">
        <p className="text-gray-700 text-sm leading-relaxed">{popup.content}</p>
      </div>

      {/* Progress bar (if auto-close) */}
      {popup.autoCloseSeconds > 0 && (
        <div className="h-1 bg-gray-100">
          <motion.div
            className="h-full bg-gradient-to-r from-blue-500 to-purple-600"
            style={{ width: `${progress}%` }}
            transition={{ duration: 0.05 }}
          />
        </div>
      )}
    </motion.div>
  );
}

// Hook for triggering popups based on page events
export function usePopupTriggers() {
  const { showPopup } = usePopup();

  // Fetch user's available popups
  const { data: userPopups } = useQuery<PopupMetadata[]>({
    queryKey: ['user-popups'],
    queryFn: () => apiClient.getPopupsForUser(),
    staleTime: 60000, // 1 minute
  });

  // Trigger page_load popups
  const triggerPageLoadPopups = useCallback(() => {
    if (!userPopups) return;

    const pageLoadPopups = userPopups.filter(
      (p) => p.trigger === 'page_load' && p.is_active
    );

    pageLoadPopups.forEach((popup) => {
      // Simple deduplication using sessionStorage
      const key = `popup_shown_${popup.id}`;
      if (!sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, 'true');
        showPopup(popup);
      }
    });
  }, [userPopups, showPopup]);

  // Trigger time_delay popups
  const triggerDelayedPopups = useCallback(() => {
    if (!userPopups) return;

    const delayedPopups = userPopups.filter(
      (p) => p.trigger === 'time_delay' && p.is_active
    );

    delayedPopups.forEach((popup) => {
      const key = `popup_shown_${popup.id}`;
      if (!sessionStorage.getItem(key)) {
        setTimeout(() => {
          sessionStorage.setItem(key, 'true');
          showPopup(popup);
        }, popup.trigger_delay_seconds * 1000);
      }
    });
  }, [userPopups, showPopup]);

  // Trigger first_login popups
  const triggerFirstLoginPopups = useCallback(() => {
    if (!userPopups) return;

    const firstLoginPopups = userPopups.filter(
      (p) => p.trigger === 'first_login' && p.is_active
    );

    firstLoginPopups.forEach((popup) => {
      const key = `popup_first_login_${popup.id}`;
      if (!localStorage.getItem(key)) {
        localStorage.setItem(key, 'true');
        showPopup(popup);
      }
    });
  }, [userPopups, showPopup]);

  // Trigger popup by button click
  const triggerButtonPopup = useCallback(
    (buttonId: number, variables?: Record<string, any>) => {
      if (!userPopups) return;

      const buttonPopup = userPopups.find(
        (p) => p.trigger === 'button_click' && p.trigger_button === buttonId && p.is_active
      );

      if (buttonPopup) {
        showPopup(buttonPopup, variables);
      }
    },
    [userPopups, showPopup]
  );

  return {
    triggerPageLoadPopups,
    triggerDelayedPopups,
    triggerFirstLoginPopups,
    triggerButtonPopup,
  };
}
