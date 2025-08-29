'use client';

import React from 'react';
import { JobStatus } from './TransactionStatusTable';

interface JobPhase {
  id: string;
  title: string;
  statuses: JobStatus[];
  color: string;
  bgColor: string;
  icon: string;
}

interface JobStatusTrackerProps {
  currentStatus: JobStatus;
  transactionId: string;
}

export default function JobStatusTracker({ currentStatus, transactionId }: JobStatusTrackerProps) {
  
  const phases: JobPhase[] = [
    {
      id: 'initiation',
      title: 'Initiation',
      statuses: ['TASK_REQUESTED', 'PLANNING_IN_PROGRESS', 'QUOTE_GENERATED', 'SERVICE_REFERENCE_CREATED'],
      color: 'text-blue-600',
      bgColor: 'bg-blue-600',
      icon: '🎯'
    },
    {
      id: 'payment',
      title: 'Payment',
      statuses: ['PAYMENT_PENDING_USER_ACTION', 'PENDING_USER_PAYMENT', 'PAYMENT_IN_PROGRESS', 'PAID'],
      color: 'text-purple-600',
      bgColor: 'bg-purple-600',
      icon: '💳'
    },
    {
      id: 'delivery',
      title: 'Service',
      statuses: ['PAYMENT_CONFIRMED', 'SERVICE_IN_PROGRESS', 'IMAGE_GENERATING', 'IMAGE_UPLOADING', 'IMAGE_GENERATED_SUCCESSFULLY'],
      color: 'text-teal-600',
      bgColor: 'bg-teal-600',
      icon: '🎨'
    },
    {
      id: 'completion',
      title: 'Complete',
      statuses: ['ASSEMBLING_CONTENT', 'CONTENT_READY', 'TASK_COMPLETED'],
      color: 'text-green-600',
      bgColor: 'bg-green-600',
      icon: '✅'
    }
  ];

  const getCurrentPhase = (status: JobStatus): string => {
    for (const phase of phases) {
      if (phase.statuses.includes(status)) {
        return phase.id;
      }
    }
    return 'initiation';
  };

  const getPhaseStatus = (phase: JobPhase): 'completed' | 'active' | 'pending' => {
    const currentPhaseId = getCurrentPhase(currentStatus);
    const currentPhaseIndex = phases.findIndex(p => p.id === currentPhaseId);
    const phaseIndex = phases.findIndex(p => p.id === phase.id);
    
    // If workflow is completely finished, mark all phases as completed (stop pulsing)
    const finalStatuses: JobStatus[] = ['TASK_COMPLETED', 'TASK_FAILED', 'CANCELLED', 'REFUNDED'];
    if (finalStatuses.includes(currentStatus)) {
      return phaseIndex <= currentPhaseIndex ? 'completed' : 'pending';
    }
    
    if (phaseIndex < currentPhaseIndex) return 'completed';
    if (phaseIndex === currentPhaseIndex) return 'active';
    return 'pending';
  };

  const getDetailedSteps = (phase: JobPhase): Array<{status: JobStatus, name: string, completed: boolean}> => {
    const statusNames: Record<JobStatus, string> = {
      'TASK_REQUESTED': 'Task Requested',
      'PLANNING_IN_PROGRESS': 'Planning',
      'QUOTE_GENERATED': 'Quote Generated',
      'SERVICE_REFERENCE_CREATED': 'Reference Created',
      'PAYMENT_PENDING_USER_ACTION': 'Payment Link Sent',
      'PENDING_USER_PAYMENT': 'Awaiting Payment',
      'PAYMENT_IN_PROGRESS': 'Processing',
      'PAID': 'Payment Confirmed',
      'PAYMENT_CONFIRMED': 'Verified',
      'SERVICE_IN_PROGRESS': 'Service Started',
      'IMAGE_GENERATING': 'Generating',
      'IMAGE_UPLOADING': 'Uploading',
      'IMAGE_GENERATED_SUCCESSFULLY': 'Generated',
      'ASSEMBLING_CONTENT': 'Assembling',
      'CONTENT_READY': 'Content Ready',
      'TASK_COMPLETED': 'Delivered',
      // Error states
      'ERROR_CREATING_INVOICE': 'Invoice Error',
      'FAILED': 'Payment Failed',
      'UNKNOWN': 'Status Unknown',
      'PAYMENT_NOT_CONFIRMED': 'Payment Issue',
      'IMAGE_GENERATION_FAILED': 'Generation Failed',
      'TASK_FAILED': 'Task Failed',
      'TIMEOUT': 'Timeout',
      'CANCELLED': 'Cancelled',
      'REFUND_PENDING': 'Refund Pending',
      'REFUNDED': 'Refunded'
    };

    const currentStatusIndex = phase.statuses.indexOf(currentStatus);
    
    return phase.statuses.map((status, index) => ({
      status,
      name: statusNames[status] || status,
      completed: currentStatusIndex >= index && phase.statuses.includes(currentStatus)
    }));
  };

  const formatJobStatus = (status: JobStatus): string => {
    return status.split('_').map(word => 
      word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
    ).join(' ');
  };

  return (
    <div className="bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 rounded-xl p-4 sm:p-8 shadow-lg">
      <div className="mb-6 sm:mb-8">
        <h3 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white mb-2">Job Progress Tracker</h3>
        <p className="text-sm sm:text-base text-gray-600 dark:text-gray-300">Transaction: <span className="font-mono text-xs sm:text-sm break-all">{transactionId}</span></p>
        <p className="text-xs sm:text-sm text-gray-500 mt-1">Current Status: <span className="font-semibold">{formatJobStatus(currentStatus)}</span></p>
      </div>

      {/* Main Progress Flow */}
      <div className="relative">
        {/* Connection Line - Desktop */}
        <div className="hidden sm:block absolute top-8 left-8 right-8 h-0.5 bg-gray-300 dark:bg-gray-600 z-0" />
        
        {/* Progress Line - Desktop */}
        <div 
          className="hidden sm:block absolute top-8 left-8 h-0.5 bg-gradient-to-r from-blue-500 via-purple-500 via-teal-500 to-green-500 z-10 transition-all duration-1000"
          style={{ 
            width: `${(phases.findIndex(p => p.id === getCurrentPhase(currentStatus)) / (phases.length - 1)) * 100}%` 
          }}
        />

        {/* Mobile Progress Line - Vertical */}
        <div className="sm:hidden absolute left-6 top-6 bottom-6 w-0.5 bg-gray-300 dark:bg-gray-600 z-0" />
        <div 
          className="sm:hidden absolute left-6 top-6 w-0.5 bg-gradient-to-b from-blue-500 via-purple-500 via-teal-500 to-green-500 z-10 transition-all duration-1000"
          style={{ 
            height: `${(phases.findIndex(p => p.id === getCurrentPhase(currentStatus)) / (phases.length - 1)) * 100}%` 
          }}
        />

                {/* Phase Circles and Content */}
        <div className="relative z-20 flex flex-col sm:flex-row justify-between space-y-8 sm:space-y-0">
          {phases.map((phase) => {
            const status = getPhaseStatus(phase);
            const isActive = status === 'active';
            const isCompleted = status === 'completed';
            
            return (
              <div key={phase.id} className="flex flex-col items-center min-w-0 flex-1">
                {/* Phase Circle */}
                <div className={`
                  w-12 h-12 sm:w-16 sm:h-16 rounded-full flex items-center justify-center text-lg sm:text-2xl font-bold border-4 transition-all duration-500
                  ${isCompleted 
                    ? `${phase.bgColor} border-white text-white shadow-lg transform scale-110` 
                    : isActive 
                      ? `bg-white border-4 ${phase.bgColor.replace('bg-', 'border-')} ${phase.color} shadow-xl transform scale-125 animate-pulse` 
                      : 'bg-gray-200 border-gray-300 text-gray-500'
                  }
                `}>
                  {isCompleted ? '✓' : phase.icon}
                </div>

                {/* Phase Title */}
                <h4 className={`
                  mt-2 sm:mt-4 font-bold text-base sm:text-lg text-center
                  ${isActive ? phase.color : isCompleted ? phase.color : 'text-gray-500'}
                `}>
                  {phase.title}
                </h4>

                {/* Phase Details */}
                <div className="mt-2 sm:mt-3 text-center min-h-[80px] sm:min-h-[120px]">
                  {getDetailedSteps(phase).map((step) => (
                    <div key={step.status} className={`
                      text-xs sm:text-sm mb-1 px-1 sm:px-2 py-1 rounded transition-all duration-300
                      ${step.completed && phase.statuses.includes(currentStatus)
                        ? `${phase.color} font-medium bg-white/50` 
                        : 'text-gray-500'
                      }
                      ${step.status === currentStatus ? 'ring-1 sm:ring-2 ring-offset-1 sm:ring-offset-2 ring-blue-400 bg-blue-50' : ''}
                    `}>
                      {step.name}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Status Summary */}
      <div className="mt-8 bg-white/50 dark:bg-black/20 rounded-lg p-4">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-sm font-medium text-gray-600 dark:text-gray-300">Progress:</span>
            <span className="ml-2 font-bold text-lg text-gray-900 dark:text-white">
              {Math.round((phases.findIndex(p => p.id === getCurrentPhase(currentStatus)) + 1) / phases.length * 100)}%
            </span>
          </div>
          <div className="flex space-x-2">
            <div className="w-3 h-3 bg-blue-500 rounded-full" />
            <div className="w-3 h-3 bg-purple-500 rounded-full" />
            <div className="w-3 h-3 bg-teal-500 rounded-full" />
            <div className="w-3 h-3 bg-green-500 rounded-full" />
          </div>
        </div>
        
        {/* Progress Bar */}
        <div className="mt-3 w-full bg-gray-200 rounded-full h-2">
          <div 
            className="bg-gradient-to-r from-blue-500 via-purple-500 via-teal-500 to-green-500 h-2 rounded-full transition-all duration-1000"
            style={{ 
              width: `${Math.round((phases.findIndex(p => p.id === getCurrentPhase(currentStatus)) + 1) / phases.length * 100)}%` 
            }}
          />
        </div>
      </div>
    </div>
  );
} 