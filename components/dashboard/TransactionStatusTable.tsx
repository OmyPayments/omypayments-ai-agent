'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { formatRelativeTime, formatCurrency } from '../../lib/utils';
import JobStatusTracker from './JobStatusTracker';

// Complete Job Status Lifecycle for Fluxo-V3
export type JobStatus = 
  // 1. Job Initiation Phase
  | 'TASK_REQUESTED' 
  | 'PLANNING_IN_PROGRESS' 
  | 'QUOTE_GENERATED' 
  | 'SERVICE_REFERENCE_CREATED'
  // 2. Payment Initiation Phase
  | 'PAYMENT_PENDING_USER_ACTION' 
  | 'ERROR_CREATING_INVOICE'
  // 3. Payment Processing Phase
  | 'PENDING_USER_PAYMENT' 
  | 'PAYMENT_IN_PROGRESS' 
  | 'PAID' 
  | 'FAILED' 
  | 'UNKNOWN'
  // 4. Service Delivery Phase
  | 'PAYMENT_CONFIRMED' 
  | 'PAYMENT_NOT_CONFIRMED' 
  | 'SERVICE_IN_PROGRESS' 
  | 'IMAGE_GENERATING' 
  | 'IMAGE_UPLOADING' 
  | 'IMAGE_GENERATED_SUCCESSFULLY' 
  | 'IMAGE_GENERATION_FAILED'
  // 5. Content Assembly Phase
  | 'ASSEMBLING_CONTENT' 
  | 'CONTENT_READY'
  // 6. Completion Phase
  | 'TASK_COMPLETED' 
  | 'TASK_FAILED'
  // 7. Error/Exception States
  | 'TIMEOUT' 
  | 'CANCELLED' 
  | 'REFUND_PENDING' 
  | 'REFUNDED';

export interface TransactionRecord {
  agentId: string; // Claude AI instance identifier
  agentName: string; // Human-readable agent name
  transactionId: string; // serviceReferenceId
  jobStatus: JobStatus;
  amount: number; // in cents
  description: string;
  createdAt: Date;
  updatedAt: Date;
  lastStatusChange: Date;
  
  // Additional context
  paymentLink?: string;
  imageUrl?: string;
  errorMessage?: string;
  processingTime?: number; // milliseconds
}

interface TransactionStatusTableProps {
  transactions: TransactionRecord[];
  onRefresh?: () => void;
}

// Custom hook for persistent expanded state
function usePersistedExpandedState() {
  const [expandedTransaction, setExpandedTransactionState] = useState<string | null>(null);

  // Load from localStorage on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('expandedJobTracker');
      if (saved) {
        setExpandedTransactionState(saved);
      }
    }
  }, []);

  // Save to localStorage whenever state changes
  const setExpandedTransaction = (transactionId: string | null) => {
    setExpandedTransactionState(transactionId);
    if (typeof window !== 'undefined') {
      if (transactionId) {
        localStorage.setItem('expandedJobTracker', transactionId);
      } else {
        localStorage.removeItem('expandedJobTracker');
      }
    }
  };

  return [expandedTransaction, setExpandedTransaction] as const;
}

// Memoized color mapping to prevent recalculation
const statusColorMap: Record<string, string> = {
  // Initiation Phase - Blue
  'TASK_REQUESTED': 'bg-blue-100 text-blue-800',
  'PLANNING_IN_PROGRESS': 'bg-blue-100 text-blue-800',
  'QUOTE_GENERATED': 'bg-blue-100 text-blue-800',
  'SERVICE_REFERENCE_CREATED': 'bg-blue-100 text-blue-800',
  
  // Payment Initiation - Purple
  'PAYMENT_PENDING_USER_ACTION': 'bg-purple-100 text-purple-800',
  'ERROR_CREATING_INVOICE': 'bg-red-100 text-red-800',
  
  // Payment Processing - Orange/Yellow
  'PENDING_USER_PAYMENT': 'bg-yellow-100 text-yellow-800',
  'PAYMENT_IN_PROGRESS': 'bg-orange-100 text-orange-800',
  'PAID': 'bg-green-100 text-green-800',
  'FAILED': 'bg-red-100 text-red-800',
  'UNKNOWN': 'bg-gray-100 text-gray-800',
  
  // Service Delivery - Teal
  'PAYMENT_CONFIRMED': 'bg-teal-100 text-teal-800',
  'PAYMENT_NOT_CONFIRMED': 'bg-red-100 text-red-800',
  'SERVICE_IN_PROGRESS': 'bg-teal-100 text-teal-800',
  'IMAGE_GENERATING': 'bg-teal-100 text-teal-800',
  'IMAGE_UPLOADING': 'bg-teal-100 text-teal-800',
  'IMAGE_GENERATED_SUCCESSFULLY': 'bg-green-100 text-green-800',
  'IMAGE_GENERATION_FAILED': 'bg-red-100 text-red-800',
  
  // Content Assembly - Indigo
  'ASSEMBLING_CONTENT': 'bg-indigo-100 text-indigo-800',
  'CONTENT_READY': 'bg-indigo-100 text-indigo-800',
  
  // Completion - Green/Red
  'TASK_COMPLETED': 'bg-green-100 text-green-800',
  'TASK_FAILED': 'bg-red-100 text-red-800',
  
  // Error/Exception - Red/Gray
  'TIMEOUT': 'bg-red-100 text-red-800',
  'CANCELLED': 'bg-gray-100 text-gray-800',
  'REFUND_PENDING': 'bg-yellow-100 text-yellow-800',
  'REFUNDED': 'bg-gray-100 text-gray-800',
};

function TransactionStatusTable({ transactions, onRefresh }: TransactionStatusTableProps) {
  const [expandedTransaction, setExpandedTransaction] = usePersistedExpandedState();

  const toggleExpanded = (transactionId: string) => {
    setExpandedTransaction(expandedTransaction === transactionId ? null : transactionId);
  };

  // Check if the currently expanded transaction still exists in the data
  const expandedTransactionExists = useMemo(() => 
    expandedTransaction && transactions.some(t => t.transactionId === expandedTransaction),
    [expandedTransaction, transactions]
  );
  
  // If expanded transaction no longer exists, clear it
  useEffect(() => {
    if (expandedTransaction && !expandedTransactionExists) {
      console.log(`🔍 Expanded transaction ${expandedTransaction} no longer exists, clearing...`);
      setExpandedTransaction(null);
    }
  }, [expandedTransaction, expandedTransactionExists, setExpandedTransaction]);
  
  const getStatusColor = (status: JobStatus): string => {
    return statusColorMap[status] || 'bg-gray-100 text-gray-800';
  };

  const getStatusPhase = useMemo(() => (status: JobStatus): string => {
    if (['TASK_REQUESTED', 'PLANNING_IN_PROGRESS', 'QUOTE_GENERATED', 'SERVICE_REFERENCE_CREATED'].includes(status)) {
      return '1. Initiation';
    }
    if (['PAYMENT_PENDING_USER_ACTION', 'ERROR_CREATING_INVOICE'].includes(status)) {
      return '2. Payment Setup';
    }
    if (['PENDING_USER_PAYMENT', 'PAYMENT_IN_PROGRESS', 'PAID', 'FAILED', 'UNKNOWN'].includes(status)) {
      return '3. Payment Processing';
    }
    if (['PAYMENT_CONFIRMED', 'PAYMENT_NOT_CONFIRMED', 'SERVICE_IN_PROGRESS', 'IMAGE_GENERATING', 'IMAGE_UPLOADING', 'IMAGE_GENERATED_SUCCESSFULLY', 'IMAGE_GENERATION_FAILED'].includes(status)) {
      return '4. Service Delivery';
    }
    if (['ASSEMBLING_CONTENT', 'CONTENT_READY'].includes(status)) {
      return '5. Content Assembly';
    }
    if (['TASK_COMPLETED', 'TASK_FAILED'].includes(status)) {
      return '6. Completion';
    }
    return '7. Exception';
  }, []);

  const formatJobStatus = useMemo(() => (status: JobStatus): string => {
    if (!status) return 'Unknown Status';
    return status.split('_').map(word => 
      word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
    ).join(' ');
  }, []);

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200">
      <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">Job Status Tracker</h3>
          <p className="text-sm text-gray-600">Real-time tracking of agent transactions and job lifecycle</p>
        </div>
        {onRefresh && (
          <button
            onClick={onRefresh}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            🔄 Refresh
          </button>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Agent ID
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Transaction ID
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Job Status
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Phase
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Amount
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Last Updated
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Description
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {transactions.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-6 py-8 text-center text-gray-500">
                  <div className="text-lg font-medium">No transactions found</div>
                  <div className="text-sm">Create a demo workflow to see transaction tracking in action</div>
                </td>
              </tr>
            ) : (
              transactions.map((transaction) => (
                <React.Fragment key={transaction.transactionId}>
                  <tr className="hover:bg-gray-50 cursor-pointer" onClick={() => toggleExpanded(transaction.transactionId)}>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex flex-col">
                        <div className="text-sm font-medium text-gray-900">
                          {transaction.agentName}
                        </div>
                        <div className="text-xs text-gray-500 font-mono">
                          {transaction.agentId}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-mono text-gray-900">
                        {transaction.transactionId}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(transaction.jobStatus)}`}>
                        {formatJobStatus(transaction.jobStatus)}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {getStatusPhase(transaction.jobStatus)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {formatCurrency(transaction.amount)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {formatRelativeTime(transaction.lastStatusChange)}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600 max-w-xs truncate">
                      {transaction.description}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <button
                        className="text-blue-600 hover:text-blue-900 flex items-center"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleExpanded(transaction.transactionId);
                        }}
                      >
                        {expandedTransaction === transaction.transactionId ? '📉 Hide' : '📊 Track'}
                      </button>
                    </td>
                  </tr>
                  {expandedTransaction === transaction.transactionId && (
                    <tr>
                      <td colSpan={8} className="px-6 py-0 bg-gray-50">
                        <div className="py-6">
                          <JobStatusTracker 
                            currentStatus={transaction.jobStatus}
                            transactionId={transaction.transactionId}
                          />
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))
            )}
          </tbody>
        </table>
      </div>

      {transactions.length > 0 && (
        <div className="px-6 py-3 bg-gray-50 border-t border-gray-200 text-sm text-gray-600">
          Showing {transactions.length} transaction{transactions.length !== 1 ? 's' : ''}
        </div>
      )}
    </div>
  );
}

// Export memoized version to prevent unnecessary re-renders
export default React.memo(TransactionStatusTable, (prevProps, nextProps) => {
  // Custom comparison to only re-render when transactions actually change
  return JSON.stringify(prevProps.transactions.map(t => ({
    id: t.transactionId,
    status: t.jobStatus,
    updated: t.updatedAt.getTime()
  }))) === JSON.stringify(nextProps.transactions.map(t => ({
    id: t.transactionId,
    status: t.jobStatus,
    updated: t.updatedAt.getTime()
  }))) && prevProps.onRefresh === nextProps.onRefresh;
}); 