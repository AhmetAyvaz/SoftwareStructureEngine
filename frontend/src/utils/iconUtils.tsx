/**
 * Icon Utilities
 * Dynamically render Lucide React icons by name
 */
import * as LucideIcons from 'lucide-react';
import { LucideProps } from 'lucide-react';

// Get icon component by name
export function getIconByName(iconName: string, props?: LucideProps): JSX.Element | null {
  if (!iconName) return null;

  // Get the icon component from lucide-react
  const IconComponent = (LucideIcons as any)[iconName];

  if (!IconComponent) {
    console.warn(`Icon "${iconName}" not found in lucide-react`);
    return null;
  }

  return <IconComponent {...props} />;
}

// Check if icon name exists
export function iconExists(iconName: string): boolean {
  return !!(LucideIcons as any)[iconName];
}
