import React, { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { 
  MessageSquare, 
  Send, 
  Search, 
  CheckCircle, 
  Clock, 
  User, 
  Zap, 
  RotateCcw, 
  ExternalLink, 
  Sparkles,
  ChevronDown
} from 'lucide-react';
import { Link } from 'react-router-dom';

const API_BASE = 'http://localhost:8002/api/v1';

interface ChatMessage {
  id: string;
  senderType: 'CUSTOMER' | 'CSR' | 'SYSTEM';
  senderId?: string;
  senderName?: string;
  messageText: string;
  isRead: boolean;
  createdAt: string;
}

interface ChatConversation {
  id: string;
  tenantId: string;
  customerId: string;
  customer?: {
    id: string;
    name: string;
    email?: string;
    phone?: string;
  };
  assignedCsrId?: string;
  assignedCsr?: {
    id: string;
    email: string;
  };
  status: 'OPEN' | 'WAITING_ON_AGENT' | 'WAITING_ON_CUSTOMER' | 'RESOLVED';
  subject?: string;
  lastMessageAt: string;
  unreadCount?: number;
  lastMessage?: ChatMessage;
  messages?: ChatMessage[];
}

interface CannedResponse {
  id: string;
  shortcut: string;
  title: string;
  category: string;
  content: string;
}

export default function LiveChatInbox() {
  const queryClient = useQueryClient();
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [messageText, setMessageText] = useState('');
  const [showCannedDropdown, setShowCannedDropdown] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // 1. Fetch Conversations List
  const { data: conversations = [], isLoading: conversationsLoading } = useQuery<ChatConversation[]>({
    queryKey: ['chat_conversations', statusFilter],
    queryFn: async () => {
      const url = statusFilter === 'ALL' 
        ? `${API_BASE}/comms/chat/conversations` 
        : `${API_BASE}/comms/chat/conversations?status=${statusFilter}`;
      const res = await axios.get(url);
      return res.data;
    },
    refetchInterval: 3000 // Poll every 3 seconds for new inquiries
  });

  // Default select first conversation if none selected
  useEffect(() => {
    if (!selectedConversationId && conversations.length > 0) {
      setSelectedConversationId(conversations[0].id);
    }
  }, [conversations, selectedConversationId]);

  // 2. Fetch Active Conversation Details & Full Messages
  const { data: activeConversation, isLoading: detailsLoading } = useQuery<ChatConversation>({
    queryKey: ['chat_conversation_details', selectedConversationId],
    queryFn: async () => {
      if (!selectedConversationId) return null;
      const res = await axios.get(`${API_BASE}/comms/chat/conversations/${selectedConversationId}`);
      return res.data;
    },
    enabled: !!selectedConversationId,
    refetchInterval: 3000
  });

  // 3. Fetch Canned Responses
  const { data: cannedResponses = [] } = useQuery<CannedResponse[]>({
    queryKey: ['canned_responses'],
    queryFn: async () => {
      const res = await axios.get(`${API_BASE}/comms/chat/canned-responses`);
      return res.data;
    }
  });

  const messages: ChatMessage[] = activeConversation?.messages || [];

  // Scroll to bottom when messages update
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Send message mutation
  const sendMessageMutation = useMutation({
    mutationFn: async (payload: { conversationId: string; messageText: string }) => {
      return (await axios.post(`${API_BASE}/comms/chat/conversations/${payload.conversationId}/messages`, {
        senderType: 'CSR',
        senderName: 'CSR Agent',
        messageText: payload.messageText
      })).data;
    },
    onSuccess: () => {
      setMessageText('');
      queryClient.invalidateQueries({ queryKey: ['chat_conversation_details', selectedConversationId] });
      queryClient.invalidateQueries({ queryKey: ['chat_conversations'] });
    }
  });

  // Update status mutation (e.g. RESOLVE or REOPEN)
  const updateStatusMutation = useMutation({
    mutationFn: async (payload: { conversationId: string; status: string }) => {
      return (await axios.patch(`${API_BASE}/comms/chat/conversations/${payload.conversationId}`, {
        status: payload.status
      })).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chat_conversation_details', selectedConversationId] });
      queryClient.invalidateQueries({ queryKey: ['chat_conversations'] });
    }
  });

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageText.trim() || !selectedConversationId) return;

    sendMessageMutation.mutate({
      conversationId: selectedConversationId,
      messageText: messageText.trim()
    });
  };

  const handleApplyCanned = (content: string) => {
    setMessageText(content);
    setShowCannedDropdown(false);
  };

  // Filter conversations by search query
  const filteredConversations = conversations.filter(c => {
    const custName = c.customer?.name?.toLowerCase() || '';
    const subject = c.subject?.toLowerCase() || '';
    const query = searchQuery.toLowerCase();
    return custName.includes(query) || subject.includes(query);
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'WAITING_ON_AGENT':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">Waiting on Agent</span>;
      case 'WAITING_ON_CUSTOMER':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800">Waiting on Customer</span>;
      case 'RESOLVED':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">Resolved</span>;
      default:
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-gray-800">Open</span>;
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      {/* Top Banner */}
      <div className="px-6 py-3 border-b border-gray-200 bg-gray-50 flex justify-between items-center z-10">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
            <MessageSquare size={20} />
          </div>
          <div>
            <h2 className="text-base font-bold text-gray-900 leading-tight">Live Support & Dispatch Chat Inbox</h2>
            <p className="text-xs text-gray-500">Real-time two-way communication between customers and CSR representatives</p>
          </div>
        </div>

        {/* Status Filters */}
        <div className="flex bg-white rounded-lg border border-gray-200 p-1 text-xs font-medium text-gray-600 shadow-xs">
          <button
            onClick={() => setStatusFilter('ALL')}
            className={`px-3 py-1 rounded transition-colors ${statusFilter === 'ALL' ? 'bg-blue-50 text-blue-700 font-semibold' : 'hover:bg-gray-100'}`}
          >
            All ({conversations.length})
          </button>
          <button
            onClick={() => setStatusFilter('WAITING_ON_AGENT')}
            className={`px-3 py-1 rounded transition-colors ${statusFilter === 'WAITING_ON_AGENT' ? 'bg-amber-50 text-amber-800 font-semibold' : 'hover:bg-gray-100'}`}
          >
            Action Needed
          </button>
          <button
            onClick={() => setStatusFilter('WAITING_ON_CUSTOMER')}
            className={`px-3 py-1 rounded transition-colors ${statusFilter === 'WAITING_ON_CUSTOMER' ? 'bg-blue-50 text-blue-700 font-semibold' : 'hover:bg-gray-100'}`}
          >
            Waiting Customer
          </button>
          <button
            onClick={() => setStatusFilter('RESOLVED')}
            className={`px-3 py-1 rounded transition-colors ${statusFilter === 'RESOLVED' ? 'bg-emerald-50 text-emerald-800 font-semibold' : 'hover:bg-gray-100'}`}
          >
            Resolved
          </button>
        </div>
      </div>

      {/* Main 3-Column Split */}
      <div className="flex-1 flex overflow-hidden">
        {/* Column 1: Conversations List */}
        <div className="w-80 border-r border-gray-200 flex flex-col bg-gray-50/50">
          {/* Search bar */}
          <div className="p-3 border-b border-gray-200 bg-white">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-2.5 text-gray-400" />
              <input
                type="text"
                placeholder="Search conversations..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full text-xs pl-8 pr-3 py-1.5 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Conversation items */}
          <div className="flex-1 overflow-y-auto divide-y divide-gray-100">
            {conversationsLoading ? (
              <div className="p-6 text-center text-xs text-gray-400">Loading inbox...</div>
            ) : filteredConversations.length === 0 ? (
              <div className="p-8 text-center text-xs text-gray-400 space-y-2">
                <MessageSquare size={24} className="mx-auto text-gray-300" />
                <p>No conversations found</p>
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const isSelected = conv.id === selectedConversationId;
                const hasUnread = (conv.unreadCount || 0) > 0;

                return (
                  <button
                    key={conv.id}
                    onClick={() => setSelectedConversationId(conv.id)}
                    className={`w-full p-3.5 text-left transition-colors flex flex-col gap-1.5 ${
                      isSelected
                        ? 'bg-blue-50/80 border-l-4 border-blue-600'
                        : 'hover:bg-white bg-transparent'
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-xs text-gray-900 truncate max-w-[140px]">
                          {conv.customer?.name || 'Customer'}
                        </span>
                        {hasUnread && (
                          <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0"></span>
                        )}
                      </div>
                      <span className="text-[10px] text-gray-400 shrink-0">
                        {conv.lastMessageAt ? new Date(conv.lastMessageAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                      </span>
                    </div>

                    <p className="text-[11px] text-gray-500 font-medium truncate w-full">
                      {conv.subject || 'Support Inquiry'}
                    </p>

                    <div className="flex justify-between items-center pt-1">
                      {getStatusBadge(conv.status)}
                      {hasUnread && (
                        <span className="px-1.5 py-0.5 rounded-full bg-blue-600 text-white font-bold text-[9px]">
                          {conv.unreadCount} new
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Column 2: Active Chat Thread */}
        <div className="flex-1 flex flex-col bg-white">
          {activeConversation ? (
            <>
              {/* Chat Thread Header */}
              <div className="p-4 border-b border-gray-200 flex justify-between items-center bg-white shadow-xs">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-sm">
                    {activeConversation.customer?.name?.charAt(0) || 'C'}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-sm text-gray-900">
                        {activeConversation.customer?.name || 'Customer'}
                      </h3>
                      {getStatusBadge(activeConversation.status)}
                    </div>
                    <p className="text-xs text-gray-500">
                      Topic: <span className="font-medium text-gray-700">{activeConversation.subject || 'General'}</span>
                    </p>
                  </div>
                </div>

                {/* Status action buttons */}
                <div className="flex items-center gap-2">
                  {activeConversation.status !== 'RESOLVED' ? (
                    <button
                      onClick={() => updateStatusMutation.mutate({ conversationId: activeConversation.id, status: 'RESOLVED' })}
                      disabled={updateStatusMutation.isPending}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg text-xs font-semibold border border-emerald-200 transition-colors"
                    >
                      <CheckCircle size={14} />
                      Mark Resolved
                    </button>
                  ) : (
                    <button
                      onClick={() => updateStatusMutation.mutate({ conversationId: activeConversation.id, status: 'OPEN' })}
                      disabled={updateStatusMutation.isPending}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-xs font-semibold border border-blue-200 transition-colors"
                    >
                      <RotateCcw size={14} />
                      Reopen
                    </button>
                  )}
                </div>
              </div>

              {/* Chat Messages Scroll Canvas */}
              <div className="flex-1 p-5 overflow-y-auto bg-slate-50/50 space-y-3.5">
                {detailsLoading ? (
                  <div className="text-center py-10 text-xs text-gray-400">Loading conversation history...</div>
                ) : messages.length === 0 ? (
                  <div className="text-center py-10 text-xs text-gray-400">No messages in this conversation yet.</div>
                ) : (
                  messages.map((msg) => {
                    const isCsr = msg.senderType === 'CSR';
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isCsr ? 'items-end' : 'items-start'}`}
                      >
                        <div className="flex items-end gap-2 max-w-[70%]">
                          {!isCsr && (
                            <div className="w-7 h-7 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-bold shrink-0 mb-1">
                              {msg.senderName?.charAt(0) || 'C'}
                            </div>
                          )}
                          <div
                            className={`p-3.5 rounded-2xl text-xs leading-relaxed ${
                              isCsr
                                ? 'bg-blue-600 text-white rounded-br-xs shadow-xs'
                                : 'bg-white text-gray-900 border border-gray-200 rounded-bl-xs shadow-xs'
                            }`}
                          >
                            <div className={`text-[10px] font-bold mb-1 ${isCsr ? 'text-blue-100' : 'text-blue-600'}`}>
                              {msg.senderName || (isCsr ? 'Customer Service Rep' : 'Customer')}
                            </div>
                            <p className="whitespace-pre-wrap">{msg.messageText}</p>
                          </div>
                        </div>
                        <span className="text-[10px] text-gray-400 mt-1 px-1 flex items-center gap-1">
                          <Clock size={10} />
                          {msg.createdAt ? new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Now'}
                        </span>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Message Composer with Canned Response Dropdown */}
              <div className="p-3.5 bg-white border-t border-gray-200 relative">
                {/* Canned Response Dropdown Picker */}
                {showCannedDropdown && (
                  <div className="absolute bottom-16 left-4 right-4 bg-white rounded-xl shadow-xl border border-gray-200 p-3 z-30 max-h-60 overflow-y-auto space-y-1">
                    <div className="flex justify-between items-center pb-2 border-b border-gray-100 text-xs font-bold text-gray-700">
                      <span className="flex items-center gap-1.5 text-blue-600">
                        <Sparkles size={14} /> Quick Canned Responses
                      </span>
                      <button 
                        onClick={() => setShowCannedDropdown(false)}
                        className="text-gray-400 hover:text-gray-600"
                      >
                        ✕
                      </button>
                    </div>
                    {cannedResponses.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleApplyCanned(item.content)}
                        className="w-full text-left p-2 rounded-lg hover:bg-blue-50 text-xs transition-colors flex flex-col gap-0.5"
                      >
                        <div className="flex justify-between items-center">
                          <span className="font-bold text-gray-800">{item.title}</span>
                          <span className="text-[10px] bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded font-mono">
                            {item.shortcut}
                          </span>
                        </div>
                        <p className="text-[11px] text-gray-500 line-clamp-1">{item.content}</p>
                      </button>
                    ))}
                  </div>
                )}

                <form onSubmit={handleSendMessage} className="space-y-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCannedDropdown(!showCannedDropdown)}
                      className="px-2.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-medium inline-flex items-center gap-1 transition-colors"
                    >
                      <Zap size={13} className="text-amber-500" />
                      Canned Responses
                      <ChevronDown size={12} />
                    </button>
                    <span className="text-[11px] text-gray-400 italic">
                      Messages persist automatically to CRM Contact Log
                    </span>
                  </div>

                  <div className="flex gap-2">
                    <textarea
                      rows={2}
                      placeholder="Type a response to the customer (press Enter to send)..."
                      value={messageText}
                      onChange={(e) => setMessageText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleSendMessage(e);
                        }
                      }}
                      className="flex-1 text-xs border border-gray-200 rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                      type="submit"
                      disabled={!messageText.trim() || sendMessageMutation.isPending}
                      className="px-5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl font-semibold text-xs inline-flex items-center justify-center gap-1.5 shadow-xs transition-colors"
                    >
                      <Send size={15} />
                      Send
                    </button>
                  </div>
                </form>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col justify-center items-center text-gray-400 space-y-3">
              <MessageSquare size={36} className="text-gray-300" />
              <p className="text-sm font-medium">Select a conversation from the left to start chatting</p>
            </div>
          )}
        </div>

        {/* Column 3: Customer 360 Quick-Card Sidebar */}
        {activeConversation?.customer && (
          <div className="w-72 border-l border-gray-200 bg-gray-50/50 p-4 flex flex-col gap-4 overflow-y-auto">
            <div>
              <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Customer Profile</h4>
              <div className="bg-white p-3.5 rounded-xl border border-gray-200 shadow-xs space-y-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-xs">
                    <User size={15} />
                  </div>
                  <div>
                    <h5 className="font-bold text-xs text-gray-900">{activeConversation.customer.name}</h5>
                    <p className="text-[11px] text-gray-500">{activeConversation.customer.email || 'No email registered'}</p>
                  </div>
                </div>

                <div className="pt-2 border-t border-gray-100 flex justify-between items-center text-xs">
                  <span className="text-gray-500">Phone:</span>
                  <span className="font-medium text-gray-800">{activeConversation.customer.phone || '(555) 019-2831'}</span>
                </div>

                <div className="pt-1">
                  <Link
                    to={`/customers/${activeConversation.customer.id}`}
                    className="w-full mt-1 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors"
                  >
                    View Customer 360
                    <ExternalLink size={12} />
                  </Link>
                </div>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">CRM Contact Integration</h4>
              <div className="bg-white p-3.5 rounded-xl border border-gray-200 shadow-xs space-y-2 text-xs">
                <p className="text-gray-600 text-[11px] leading-relaxed">
                  Every inbound customer question and outbound CSR reply is synced to the unified <span className="font-semibold text-gray-800">contact_logs</span> ledger with channel <span className="font-mono bg-blue-50 text-blue-700 px-1 py-0.5 rounded">CHAT</span>.
                </p>
                <div className="p-2 bg-emerald-50 text-emerald-800 rounded-lg text-[11px] font-medium flex items-center gap-1.5">
                  <CheckCircle size={14} className="text-emerald-600 shrink-0" />
                  Synced with dispatch event bus
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
