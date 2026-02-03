/**
 * Settings Page - Metadata Management
 * UI for creating tables, columns, buttons, and dialogs
 */
import { useState } from 'react';
import { Plus, Table, Columns, MousePointerClick, MessageSquare, Palette, FormInput, Bell, Link2 } from 'lucide-react';
import CreateColumnForm from '@/components/settings/CreateColumnForm';
import CreateButtonForm from '@/components/settings/CreateButtonForm';
import TableList from '@/components/settings/TableList';
import ColumnList from '@/components/settings/ColumnList';
import ButtonList from '@/components/settings/ButtonList';
import FieldList from '@/components/settings/FieldList';
import TableFieldList from '@/components/settings/TableFieldList';
import DialogList from '@/components/settings/DialogList';
import DatabaseSchemaBuilder from '@/components/settings/DatabaseSchemaBuilder';
import CustomizationForm from '@/components/settings/CustomizationForm';
import PopupManager from '@/components/settings/PopupManager';
import TableRelationships from '@/components/settings/TableRelationships';
type TabType = 'tables' | 'columns' | 'fields' | 'buttons' | 'dialogs' | 'popups' | 'customization' | 'relationships';
type TableFilterType = 'all' | 'parent' | 'child' | 'independent';

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<TabType>('tables');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [fieldSubTab, setFieldSubTab] = useState<'form' | 'table'>('form');
  const [buttonSubTab, setButtonSubTab] = useState<'page' | 'dialog'>('page');
  const [tableFilter, setTableFilter] = useState<TableFilterType>('all');

  const tabs = [
    { id: 'tables', label: 'Sayfa Tabloları', icon: Table },
    { id: 'relationships', label: 'Tablo İlişkileri', icon: Link2 },
    { id: 'columns', label: 'Sütunlar', icon: Columns },
    { id: 'fields', label: 'Alanlar', icon: FormInput },
    { id: 'buttons', label: 'Butonlar', icon: MousePointerClick },
    { id: 'dialogs', label: 'Dialog Ekranları', icon: MessageSquare },
    { id: 'popups', label: 'Pop-up\'lar', icon: Bell },
    { id: 'customization', label: 'Özelleştirme', icon: Palette },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Sayfa Yönetimi</h2>
          <p className="text-gray-600 mt-2">
            Tablolar, sütunlar ve butonları yönetin
          </p>
        </div>
        {activeTab !== 'customization' && activeTab !== 'popups' && (
          <button
            onClick={() => setShowCreateForm(true)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-5 h-5" />
            {activeTab === 'tables' && 'Yeni Tablo'}
            {activeTab === 'columns' && 'Yeni Sütun'}
            {activeTab === 'fields' && fieldSubTab === 'form' && 'Yeni Form Alanı'}
            {activeTab === 'fields' && fieldSubTab === 'table' && 'Yeni Dialog Tablosu'}
            {activeTab === 'buttons' && buttonSubTab === 'page' && 'Yeni Sayfa Butonu'}
            {activeTab === 'buttons' && buttonSubTab === 'dialog' && 'Yeni Dialog Butonu'}
            {activeTab === 'dialogs' && 'Yeni Dialog'}
          </button>
        )}
        {activeTab === 'popups' && (
          <button
            onClick={() => setShowCreateForm(true)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-5 h-5" />
            Yeni Pop-up
          </button>
        )}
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
                  onClick={() => {
                    setActiveTab(tab.id as TabType);
                    setShowCreateForm(false);
                  }}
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
          {activeTab === 'popups' ? (
            <PopupManager
              showCreateForm={showCreateForm}
              onCloseCreateForm={() => setShowCreateForm(false)}
            />
          ) : activeTab === 'dialogs' ? (
            <DialogList
              showCreateDialog={showCreateForm}
              onCloseCreateDialog={() => setShowCreateForm(false)}
            />
          ) : activeTab === 'tables' ? (
            <div className="space-y-4">
              {/* Sub-tabs for Tables - Parent/Child/Independent/All */}
              <div className="flex gap-2 border-b">
                <button
                  onClick={() => {
                    setTableFilter('all');
                    setShowCreateForm(false);
                  }}
                  className={`px-4 py-2 font-medium border-b-2 transition-colors ${
                    tableFilter === 'all'
                      ? 'border-blue-600 text-blue-600'
                      : 'border-transparent text-gray-600 hover:text-gray-900'
                  }`}
                >
                  📊 Tümü
                </button>
                <button
                  onClick={() => {
                    setTableFilter('parent');
                    setShowCreateForm(false);
                  }}
                  className={`px-4 py-2 font-medium border-b-2 transition-colors ${
                    tableFilter === 'parent'
                      ? 'border-blue-600 text-blue-600'
                      : 'border-transparent text-gray-600 hover:text-gray-900'
                  }`}
                >
                  🔷 Parents
                </button>
                <button
                  onClick={() => {
                    setTableFilter('child');
                    setShowCreateForm(false);
                  }}
                  className={`px-4 py-2 font-medium border-b-2 transition-colors ${
                    tableFilter === 'child'
                      ? 'border-blue-600 text-blue-600'
                      : 'border-transparent text-gray-600 hover:text-gray-900'
                  }`}
                >
                  🔗 Childs
                </button>
                <button
                  onClick={() => {
                    setTableFilter('independent');
                    setShowCreateForm(false);
                  }}
                  className={`px-4 py-2 font-medium border-b-2 transition-colors ${
                    tableFilter === 'independent'
                      ? 'border-blue-600 text-blue-600'
                      : 'border-transparent text-gray-600 hover:text-gray-900'
                  }`}
                >
                  📄 Independent
                </button>
              </div>

              {/* Content */}
              {showCreateForm ? (
                <DatabaseSchemaBuilder onClose={() => setShowCreateForm(false)} />
              ) : (
                <TableList filter={tableFilter} />
              )}
            </div>
          ) : activeTab === 'relationships' ? (
            <TableRelationships />
          ) : activeTab === 'fields' ? (
            <div className="space-y-4">
              {/* Sub-tabs for Fields */}
              <div className="flex gap-2 border-b">
                <button
                  onClick={() => {
                    setFieldSubTab('form');
                    setShowCreateForm(false);
                  }}
                  className={`px-4 py-2 font-medium border-b-2 transition-colors ${
                    fieldSubTab === 'form'
                      ? 'border-blue-600 text-blue-600'
                      : 'border-transparent text-gray-600 hover:text-gray-900'
                  }`}
                >
                  📝 Form Alanları
                </button>
                <button
                  onClick={() => {
                    setFieldSubTab('table');
                    setShowCreateForm(false);
                  }}
                  className={`px-4 py-2 font-medium border-b-2 transition-colors ${
                    fieldSubTab === 'table'
                      ? 'border-blue-600 text-blue-600'
                      : 'border-transparent text-gray-600 hover:text-gray-900'
                  }`}
                >
                  📊 Dialog Tabloları
                </button>
              </div>

              {/* Content */}
              {fieldSubTab === 'form' ? (
                <FieldList
                  showCreateForm={showCreateForm}
                  onCloseCreateForm={() => setShowCreateForm(false)}
                />
              ) : (
                <TableFieldList
                  showCreateForm={showCreateForm}
                  onCloseCreateForm={() => setShowCreateForm(false)}
                />
              )}
            </div>
          ) : activeTab === 'customization' ? (
            <CustomizationForm />
          ) : activeTab === 'buttons' ? (
            <div className="space-y-4">
              {/* Sub-tabs for Buttons */}
              <div className="flex gap-2 border-b">
                <button
                  onClick={() => {
                    setButtonSubTab('page');
                    setShowCreateForm(false);
                  }}
                  className={`px-4 py-2 font-medium border-b-2 transition-colors ${
                    buttonSubTab === 'page'
                      ? 'border-blue-600 text-blue-600'
                      : 'border-transparent text-gray-600 hover:text-gray-900'
                  }`}
                >
                  📄 Sayfa Butonları
                </button>
                <button
                  onClick={() => {
                    setButtonSubTab('dialog');
                    setShowCreateForm(false);
                  }}
                  className={`px-4 py-2 font-medium border-b-2 transition-colors ${
                    buttonSubTab === 'dialog'
                      ? 'border-blue-600 text-blue-600'
                      : 'border-transparent text-gray-600 hover:text-gray-900'
                  }`}
                >
                  💬 Dialog Butonları
                </button>
              </div>

              {/* Content */}
              {showCreateForm ? (
                <CreateButtonForm
                  onClose={() => setShowCreateForm(false)}
                  defaultButtonType={buttonSubTab === 'dialog' ? 'dialog_button' : 'row'}
                />
              ) : (
                <ButtonList filterType={buttonSubTab} />
              )}
            </div>
          ) : showCreateForm ? (
            <div>
              {activeTab === 'columns' && (
                <CreateColumnForm onClose={() => setShowCreateForm(false)} />
              )}
            </div>
          ) : (
            <div>
              {activeTab === 'columns' && <ColumnList />}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
