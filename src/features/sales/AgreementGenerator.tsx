import React, { useState } from 'react';
import axios from '../../auth/apiClient';

export const AgreementGenerator: React.FC = () => {
  const [formData, setFormData] = useState({
    customerId: '',
    propertyId: '',
    cadence: '',
    amount: '',
    startDate: '',
  });

  const [status, setStatus] = useState<string | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setStatus('Generating...');
      await axios.post('/api/v1/agreements', {
        ...formData,
        amount: Number(formData.amount),
      });
      setStatus('Agreement draft generated successfully!');
      setFormData({ customerId: '', propertyId: '', cadence: '', amount: '', startDate: '' });
    } catch (error) {
      console.error(error);
      setStatus('Failed to generate agreement.');
    }
  };

  return (
    <div className="p-4 border rounded-md shadow-sm bg-white">
      <h2 className="text-xl font-bold mb-4">Generate Agreement Draft</h2>
      {status && <div className="mb-4 text-sm font-medium">{status}</div>}
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <label className="block text-sm font-medium mb-1">Customer ID</label>
          <input
            name="customerId"
            value={formData.customerId}
            onChange={handleChange}
            className="w-full border rounded p-2"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Property ID</label>
          <input
            name="propertyId"
            value={formData.propertyId}
            onChange={handleChange}
            className="w-full border rounded p-2"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Cadence</label>
          <select
            name="cadence"
            value={formData.cadence}
            onChange={handleChange}
            className="w-full border rounded p-2"
            required
          >
            <option value="">Select Cadence...</option>
            <option value="monthly">Monthly</option>
            <option value="quarterly">Quarterly</option>
            <option value="yearly">Yearly</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Amount</label>
          <input
            name="amount"
            type="number"
            value={formData.amount}
            onChange={handleChange}
            className="w-full border rounded p-2"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Start Date</label>
          <input
            name="startDate"
            type="date"
            value={formData.startDate}
            onChange={handleChange}
            className="w-full border rounded p-2"
            required
          />
        </div>
        <button
          type="submit"
          className="bg-blue-600 text-white py-2 px-4 rounded hover:bg-blue-700"
        >
          Generate Agreement
        </button>
      </form>
    </div>
  );
};
