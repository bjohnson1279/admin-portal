import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Star, TrendingUp, TrendingDown, Minus, MessageCircle } from 'lucide-react';

const API_BASE = 'http://localhost:8002/api/v1';

interface TechnicianScore {
  technicianId: string;
  name: string;
  avgScore: number;
  count: number;
}

interface Feedback {
  score: number | null;
  comments: string;
  customerName: string;
  technicianName: string | null;
  respondedAt: string;
}

interface DashboardData {
  npsScore: number;
  avgScore: number;
  total: number;
  promoters: number;
  passives: number;
  detractors: number;
  technicianScores: TechnicianScore[];
  recentFeedback: Feedback[];
}

export default function NpsDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await axios.get(`${API_BASE}/surveys/nps-dashboard`);
        setData(res.data);
      } catch (err) {
        // Mock data for development
        setData({
          npsScore: 42,
          avgScore: 7.8,
          total: 156,
          promoters: 78,
          passives: 45,
          detractors: 33,
          technicianScores: [
            { technicianId: '1', name: 'Marcus Rivera', avgScore: 9.2, count: 34 },
            { technicianId: '2', name: 'Jake Thompson', avgScore: 8.5, count: 28 },
            { technicianId: '3', name: 'Sara Chen', avgScore: 7.1, count: 22 },
          ],
          recentFeedback: [
            { score: 10, comments: 'Excellent service! Marcus was very thorough.', customerName: 'John Doe', technicianName: 'Marcus Rivera', respondedAt: new Date().toISOString() },
            { score: 3, comments: 'Technician was late and didn\'t explain what was done.', customerName: 'Jane Smith', technicianName: 'Jake Thompson', respondedAt: new Date(Date.now() - 86400000).toISOString() },
            { score: 8, comments: 'Good job overall.', customerName: 'Bob Wilson', technicianName: 'Sara Chen', respondedAt: new Date(Date.now() - 172800000).toISOString() },
          ]
        });
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading || !data) return <div className="p-8 text-gray-500 animate-pulse">Loading NPS Dashboard...</div>;

  const getNpsColor = (score: number) => {
    if (score >= 50) return 'text-green-600';
    if (score >= 0) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getScoreBadge = (score: number | null) => {
    if (score === null) return 'bg-gray-100 text-gray-600';
    if (score >= 9) return 'bg-green-100 text-green-700';
    if (score >= 7) return 'bg-yellow-100 text-yellow-700';
    return 'bg-red-100 text-red-700';
  };

  const pctPromoter = data.total > 0 ? Math.round((data.promoters / data.total) * 100) : 0;
  const pctPassive = data.total > 0 ? Math.round((data.passives / data.total) * 100) : 0;
  const pctDetractor = data.total > 0 ? Math.round((data.detractors / data.total) * 100) : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Star className="text-yellow-500" /> NPS & Customer Satisfaction
        </h1>
        <p className="text-sm text-gray-500 mt-1">Net Promoter Score based on post-service surveys</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 text-center">
          <div className="text-sm font-medium text-gray-500 mb-1">NPS Score</div>
          <div className={`text-4xl font-bold ${getNpsColor(data.npsScore)}`}>{data.npsScore}</div>
          <div className="text-xs text-gray-400 mt-1">-100 to 100 scale</div>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 text-center">
          <div className="text-sm font-medium text-gray-500 mb-1">Avg Rating</div>
          <div className="text-4xl font-bold text-blue-600">{data.avgScore}</div>
          <div className="text-xs text-gray-400 mt-1">out of 10</div>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 text-center">
          <div className="text-sm font-medium text-gray-500 mb-1">Total Responses</div>
          <div className="text-4xl font-bold text-gray-900">{data.total}</div>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="text-sm font-medium text-gray-500 mb-3">Breakdown</div>
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-1 text-green-600"><TrendingUp size={14}/> Promoters</span>
              <span className="font-bold">{data.promoters} ({pctPromoter}%)</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-1 text-yellow-600"><Minus size={14}/> Passives</span>
              <span className="font-bold">{data.passives} ({pctPassive}%)</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-1 text-red-600"><TrendingDown size={14}/> Detractors</span>
              <span className="font-bold">{data.detractors} ({pctDetractor}%)</span>
            </div>
          </div>
        </div>
      </div>

      {/* NPS Bar */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-3">Distribution</h2>
        <div className="w-full h-8 rounded-full overflow-hidden flex">
          <div className="bg-green-500 h-full flex items-center justify-center text-white text-xs font-bold" style={{ width: `${pctPromoter}%` }}>
            {pctPromoter > 10 ? `${pctPromoter}%` : ''}
          </div>
          <div className="bg-yellow-400 h-full flex items-center justify-center text-white text-xs font-bold" style={{ width: `${pctPassive}%` }}>
            {pctPassive > 10 ? `${pctPassive}%` : ''}
          </div>
          <div className="bg-red-500 h-full flex items-center justify-center text-white text-xs font-bold" style={{ width: `${pctDetractor}%` }}>
            {pctDetractor > 10 ? `${pctDetractor}%` : ''}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Technician Leaderboard */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Technician Satisfaction Ranking</h2>
          <div className="space-y-3">
            {(data.technicianScores || []).map((tech, i) => (
              <div key={tech.technicianId} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center gap-3">
                  <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                    i === 0 ? 'bg-yellow-100 text-yellow-700' : 'bg-gray-200 text-gray-600'
                  }`}>{i + 1}</span>
                  <span className="font-medium text-gray-900">{tech.name}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm text-gray-500">{tech.count} reviews</span>
                  <span className={`px-2 py-0.5 rounded-full text-sm font-bold ${
                    tech.avgScore >= 9 ? 'bg-green-100 text-green-700' :
                    tech.avgScore >= 7 ? 'bg-yellow-100 text-yellow-700' :
                    'bg-red-100 text-red-700'
                  }`}>{tech.avgScore}</span>
                </div>
              </div>
            ))}
            {(!data.technicianScores || data.technicianScores.length === 0) && (
              <div className="text-sm text-gray-500 italic">No technician-level data yet.</div>
            )}
          </div>
        </div>

        {/* Recent Feedback */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <MessageCircle size={20} /> Recent Feedback
          </h2>
          <div className="space-y-3 max-h-96 overflow-y-auto">
            {(data.recentFeedback || []).map((fb, i) => (
              <div key={i} className="p-3 border border-gray-100 rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium text-gray-900">{fb.customerName}</span>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${getScoreBadge(fb.score)}`}>
                    {fb.score}/10
                  </span>
                </div>
                <p className="text-sm text-gray-600 italic">"{fb.comments}"</p>
                <div className="flex items-center gap-2 mt-2 text-xs text-gray-400">
                  {fb.technicianName && <span>Tech: {fb.technicianName}</span>}
                  <span>·</span>
                  <span>{new Date(fb.respondedAt).toLocaleDateString()}</span>
                </div>
              </div>
            ))}
            {(!data.recentFeedback || data.recentFeedback.length === 0) && (
              <div className="text-sm text-gray-500 italic">No feedback with comments yet.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
