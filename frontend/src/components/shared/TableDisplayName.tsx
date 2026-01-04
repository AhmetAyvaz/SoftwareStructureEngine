/**
 * TableDisplayName Component
 * Displays table name with DB table name and badge for shared tables
 */
import { Link2 } from 'lucide-react';

interface TableDisplayNameProps {
  displayName: string;
  actualDbTable: string;
  isShared?: boolean;
  showBadge?: boolean;
  className?: string;
}

export default function TableDisplayName({
  displayName,
  actualDbTable,
  isShared = false,
  showBadge = true,
  className = ''
}: TableDisplayNameProps) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <span>
        {displayName} <span className="text-gray-500">({actualDbTable})</span>
      </span>
      {isShared && showBadge && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-100 text-blue-700 text-xs font-medium rounded">
          <Link2 className="w-3 h-3" />
          Ortak
        </span>
      )}
    </span>
  );
}
