'use client';

import React, { useState } from 'react';
import { ActiveTab } from '@/types';
import {
  MessageSquare,
  FileText,
  LayoutDashboard,
  Plus,
  PanelLeftClose,
  PanelLeft,
  MessageCircle,
  Trash2,
  Network,
  Activity,
  LogIn,
  LogOut,
  X,
} from 'lucide-react';

interface SidebarProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  documentCount: number;
  onNewChat: () => void;
  conversations?: Array<{ id: string; title: string }>;
  currentConversationId?: string | null;
  onSelectConversation?: (id: string) => void;
  onDeleteConversation?: (id: string) => void;
  user: { id: string; name: string; email: string } | null;
  onOpenAuthModal: (mode?: 'login' | 'register') => void;
  onLogout: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  documentCount,
  onNewChat,
  conversations = [],
  currentConversationId,
  onSelectConversation,
  onDeleteConversation,
  user,
  onOpenAuthModal,
  onLogout,
  mobileOpen,
  onCloseMobile,
}) => {
  const [collapsed, setCollapsed] = useState(false);

  const navItems = [
    { id: 'chat' as ActiveTab, label: 'Research Chat', icon: MessageSquare },
    { id: 'documents' as ActiveTab, label: 'Library', icon: FileText, count: documentCount },
    { id: 'graph' as ActiveTab, label: 'Connections', icon: Network },
    { id: 'analytics' as ActiveTab, label: 'Insights', icon: Activity },
    { id: 'dashboard' as ActiveTab, label: 'Overview', icon: LayoutDashboard },
  ];

  const handleNavClick = (tab: ActiveTab) => {
    setActiveTab(tab);
    onCloseMobile();
  };

  return (
    <>
      {/* Mobile Slide-Over Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-[#181A18]/35 backdrop-blur-[2px] z-40 lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 lg:sticky lg:top-0 lg:z-30 h-screen bg-[#F3F1EB] text-[#181A18] border-r border-[#E6E3DA] flex flex-col justify-between select-none transition-all duration-200 shrink-0 ${
          mobileOpen ? 'translate-x-0 w-64 shadow-2xl' : '-translate-x-full lg:translate-x-0'
        } ${collapsed ? 'lg:w-16' : 'lg:w-64'}`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          {/* Brand Header */}
          <div className="h-14 px-3.5 flex items-center justify-between border-b border-[#E6E3DA] shrink-0">
            {(!collapsed || mobileOpen) && (
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-[#1F6F54] text-white flex items-center justify-center font-bold text-xs shrink-0">
                  B
                </div>
                <span className="font-semibold text-[15px] tracking-tight text-[#181A18] truncate">
                  BrainSync
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setCollapsed(!collapsed)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden lg:inline-flex p-1.5 rounded-lg text-[#5C615C] hover:text-[#181A18] hover:bg-[#E8E5DC] transition-colors cursor-pointer"
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <PanelLeft className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation"
              className="lg:hidden p-1.5 rounded-lg text-[#5C615C] hover:text-[#181A18] hover:bg-[#E8E5DC] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Primary Action: New Thread */}
          <div className="p-3 pb-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onNewChat();
                onCloseMobile();
              }}
              className={`w-full flex items-center gap-2 bg-[#FFFFFF] hover:bg-[#FAF9F6] text-[#181A18] border border-[#D4CFC3] font-semibold text-xs rounded-xl py-2.5 shadow-xs transition-colors cursor-pointer ${
                collapsed && !mobileOpen ? 'justify-center px-0' : 'px-3'
              }`}
              title="New thread"
            >
              <Plus className="w-4 h-4 text-[#1F6F54] shrink-0" />
              {(!collapsed || mobileOpen) && <span>New thread</span>}
            </button>
          </div>

          {/* Navigation */}
          <nav className="px-2.5 py-1.5 space-y-0.5 border-b border-[#E6E3DA] pb-3 shrink-0" aria-label="Workspace navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  title={collapsed && !mobileOpen ? item.label : undefined}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13px] transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#E8F3EE] text-[#165640] font-semibold'
                      : 'text-[#5C615C] hover:text-[#181A18] hover:bg-[#EAE7DF]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[#1F6F54]' : 'text-[#7A7F7A]'
                      }`}
                    />
                    {(!collapsed || mobileOpen) && <span className="truncate">{item.label}</span>}
                  </div>

                  {(!collapsed || mobileOpen) && item.count !== undefined && item.count > 0 && (
                    <span
                      className={`text-[11px] font-mono px-1.5 py-0.5 rounded-full ${
                        isActive
                          ? 'bg-[#D5ECE1] text-[#165640] font-semibold'
                          : 'bg-[#E6E3DA] text-[#5C615C]'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Recent Threads */}
          {(!collapsed || mobileOpen) && (
            <div className="px-3 pt-3 pb-2 flex-1 overflow-y-auto min-h-0">
              <p className="px-2 pb-1.5 text-[10px] font-semibold text-[#8A8F8A] uppercase tracking-wider">
                Recent Threads
              </p>

              {!user ? (
                <p className="px-2 text-xs text-[#8A8F8A] leading-relaxed">
                  Sign in to save threads and documents across sessions.
                </p>
              ) : conversations.length === 0 ? (
                <p className="px-2 text-xs text-[#8A8F8A]">No saved threads yet.</p>
              ) : (
                <div className="space-y-0.5">
                  {conversations.map((conv) => {
                    const isCurrent = currentConversationId === conv.id && activeTab === 'chat';
                    return (
                      <div
                        key={conv.id}
                        className={`group flex items-center justify-between px-2 py-1.5 rounded-lg text-xs transition-colors ${
                          isCurrent
                            ? 'bg-[#FFFFFF] text-[#181A18] font-medium border border-[#E6E3DA]'
                            : 'text-[#5C615C] hover:text-[#181A18] hover:bg-[#EAE7DF]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSelectConversation?.(conv.id);
                            onCloseMobile();
                          }}
                          className="flex items-center gap-2 text-left truncate flex-1 cursor-pointer min-w-0"
                        >
                          <MessageCircle className="w-3.5 h-3.5 shrink-0 text-[#8A8F8A]" />
                          <span className="truncate">{conv.title}</span>
                        </button>

                        {onDeleteConversation && (
                          <button
                            type="button"
                            aria-label={`Delete ${conv.title}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteConversation(conv.id);
                            }}
                            className="opacity-0 group-hover:opacity-100 p-1 rounded text-[#8A8F8A] hover:text-[#DC2626] hover:bg-[#FEE2E2]/60 transition-all cursor-pointer shrink-0"
                            title="Delete thread"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Account Footer */}
        <div className="p-3 border-t border-[#E6E3DA] shrink-0">
          {user ? (
            <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#E6E3DA]">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-full bg-[#E8F3EE] border border-[#B9DEC9] text-[#165640] flex items-center justify-center font-semibold text-xs shrink-0">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                {(!collapsed || mobileOpen) && (
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#181A18] truncate">{user.name}</p>
                    <p className="text-[10px] text-[#8A8F8A] truncate">{user.email}</p>
                  </div>
                )}
              </div>

              {(!collapsed || mobileOpen) && (
                <button
                  type="button"
                  onClick={onLogout}
                  aria-label="Sign out"
                  title="Sign out"
                  className="p-1.5 text-[#8A8F8A] hover:text-[#DC2626] hover:bg-[#FEF2F2] rounded-lg transition-colors cursor-pointer shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                onCloseMobile();
                onOpenAuthModal('login');
              }}
              className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-[#1F6F54] hover:bg-[#165640] text-white text-xs font-semibold transition-colors cursor-pointer ${
                collapsed && !mobileOpen ? 'justify-center px-0' : ''
              }`}
              title="Sign in"
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" />
              {(!collapsed || mobileOpen) && <span>Sign in / Demo</span>}
            </button>
          )}
        </div>
      </aside>
    </>
  );
};
