/**
 * User Management Page
 * Manages users and roles with tabs
 */
import { useState } from 'react';
import { Users, Shield } from 'lucide-react';
import UsersTab from './UsersTab';
import RolesTab from './RolesTab';

type TabType = 'users' | 'roles';

export default function UserManagementPage() {
  const [activeTab, setActiveTab] = useState<TabType>('users');

  const tabs = [
    { id: 'users', label: 'Kullanıcılar', icon: Users },
    { id: 'roles', label: 'Roller', icon: Shield },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-gray-800">Kullanıcı Yönetimi</h2>
        <p className="text-gray-600 mt-2">
          Kullanıcıları ve rollerini yönetin
        </p>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-lg border">
        <div className="border-b">
          <nav className="flex">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as TabType)}
                  className={`
                    flex items-center gap-2 px-6 py-4 border-b-2 font-medium transition-colors
                    ${
                      activeTab === tab.id
                        ? 'border-blue-600 text-blue-600'
                        : 'border-transparent text-gray-600 hover:text-gray-900'
                    }
                  `}
                >
                  <Icon className="w-5 h-5" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-6">
          {activeTab === 'users' ? <UsersTab /> : <RolesTab />}
        </div>
      </div>
    </div>
  );
}
