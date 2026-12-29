"use client";

import React, { useState } from 'react';
import { salesService, SalesFilterOption } from '@/services/salesService';
import { CustomSelect } from '@/components/ui/CustomSelect';

interface ReassignMerchantModalProps {
  isOpen: boolean;
  merchantId: string | null;
  merchantName?: string;
  storeName?: string;
  currentSalesName?: string;
  salesOptions: SalesFilterOption[];
  onClose: () => void;
  onSuccess: () => void;
}

export const ReassignMerchantModal: React.FC<ReassignMerchantModalProps> = ({
  isOpen,
  merchantId,
  merchantName,
  storeName,
  currentSalesName,
  salesOptions,
  onClose,
  onSuccess,
}) => {
  const [selectedSalesId, setSelectedSalesId] = useState<string>(
    salesOptions[0]?.id || ''
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !merchantId) return null;

  const handleReassign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSalesId) {
      setError('Please select a replacement sales representative.');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      await salesService.reassignMerchant(merchantId, { salesId: selectedSalesId });
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to reassign store.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl shadow-2xl border border-gray-200 w-full max-w-md overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-gray-50 via-teal-50/40 to-white border-b border-gray-200 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <span className="w-8 h-8 rounded-xl bg-teal-500/10 text-teal-600 flex items-center justify-center">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
              </svg>
            </span>
            <div>
              <h3 className="text-sm font-bold text-gray-900 leading-tight">Reassign Store</h3>
              <p className="text-[11px] text-gray-400">Transfer merchant management to another sales representative</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 p-1.5 rounded-lg hover:bg-gray-100 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleReassign} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          {/* Info Toko */}
          <div className="p-3 bg-gray-50 rounded-xl border border-gray-200/80 text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-gray-500">Store:</span>
              <span className="font-bold text-gray-900">{storeName || '-'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Owner:</span>
              <span className="font-semibold text-gray-800">{merchantName || '-'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Current Sales Rep:</span>
              <span className="font-semibold text-teal-700">{currentSalesName || '-'}</span>
            </div>
          </div>

          {/* Select New Sales Rep */}
          <CustomSelect
            label="Select New Sales Rep *"
            size="sm"
            value={selectedSalesId}
            onChange={setSelectedSalesId}
            placeholder="Select sales rep..."
            options={salesOptions.map((opt) => ({
              value: opt.id,
              label: `${opt.name} (${opt.workerId})`,
              description: `${opt.storeCount} Active Stores`,
            }))}
          />

          {/* Actions */}
          <div className="pt-3 border-t border-gray-100 flex items-center justify-end space-x-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 text-xs font-semibold bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white rounded-xl shadow-sm transition-colors flex items-center space-x-1.5"
            >
              {loading ? (
                <>
                  <svg className="w-3.5 h-3.5 animate-spin" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                  </svg>
                  <span>Saving...</span>
                </>
              ) : (
                <span>Confirm Reassignment</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
