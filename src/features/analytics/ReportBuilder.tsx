import { apiFetch } from '../../auth/apiClient';
import { useState } from 'react';
import { Download, FileText, Calendar, Filter } from 'lucide-react';

export default function ReportBuilder() {
  const [reportType, setReportType] = useState('revenue');
  const [format, setFormat] = useState('csv');
  const [isExporting, setIsExporting] = useState(false);

  const handleExport = async () => {
    try {
      setIsExporting(true);
      const token = sessionStorage.getItem('crm_access_token') || '';
      const response = await apiFetch(`/api/v1/analytics/reports/export?type=${reportType}&format=${format}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) throw new Error('Failed to export');
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${reportType}-report.${format}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
    } catch (error) {
      console.error(error);
      alert('Failed to generate report');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-8">
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
        <h2 className="text-3xl font-bold text-gray-800 mb-2">Report Builder</h2>
        <p className="text-gray-500">Generate and schedule custom analytics reports.</p>
      </div>

      <div className="bg-white p-8 rounded-xl shadow-sm border border-gray-100 space-y-8">
        <div className="space-y-4">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-500" />
            1. Select Report Type
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {['revenue', 'productivity', 'chemicals'].map((type) => (
              <button
                key={type}
                onClick={() => setReportType(type)}
                className={`p-4 border rounded-lg text-left transition-all ${reportType === type ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-200' : 'border-gray-200 hover:border-blue-300'}`}
              >
                <div className="font-semibold capitalize text-gray-900">{type}</div>
                <div className="text-sm text-gray-500 mt-1">Export {type} data</div>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Calendar className="w-5 h-5 text-purple-500" />
            2. Select Date Range
          </h3>
          <div className="flex gap-4">
            <input type="date" className="border border-gray-300 rounded-lg p-2 flex-1" />
            <span className="flex items-center text-gray-400">to</span>
            <input type="date" className="border border-gray-300 rounded-lg p-2 flex-1" />
          </div>
        </div>

        <div className="space-y-4">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Filter className="w-5 h-5 text-emerald-500" />
            3. Choose Format
          </h3>
          <div className="flex gap-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="radio" name="format" value="csv" checked={format === 'csv'} onChange={(e) => setFormat(e.target.value)} className="w-4 h-4 text-blue-600" />
              <span>CSV (Spreadsheet)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="radio" name="format" value="pdf" checked={format === 'pdf'} onChange={(e) => setFormat(e.target.value)} className="w-4 h-4 text-blue-600" />
              <span>PDF (Document)</span>
            </label>
          </div>
        </div>

        <div className="pt-6 border-t border-gray-100 flex justify-end gap-4">
          <button className="px-6 py-2 text-gray-600 hover:bg-gray-50 font-medium rounded-lg transition-colors">
            Schedule Weekly
          </button>
          <button 
            disabled={isExporting}
            onClick={handleExport}
            className="px-6 py-2 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            {isExporting ? 'Generating...' : 'Download Report'}
          </button>
        </div>
      </div>
    </div>
  );
}
