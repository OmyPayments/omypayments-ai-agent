import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import JobStatusTracker from './JobStatusTracker';
import { JobStatus } from './TransactionStatusTable';

describe('JobStatusTracker', () => {
  const defaultProps = {
    currentStatus: 'PENDING_USER_PAYMENT' as JobStatus,
    transactionId: 'tx-test-123',
  };

  describe('Rendering', () => {
    it('should render title and transaction ID', () => {
      render(<JobStatusTracker {...defaultProps} />);
      
      expect(screen.getByText('Job Progress Tracker')).toBeInTheDocument();
      expect(screen.getByText('tx-test-123')).toBeInTheDocument();
    });

    it('should display current status', () => {
      render(<JobStatusTracker {...defaultProps} />);
      
      expect(screen.getByText('Current Status:')).toBeInTheDocument();
      expect(screen.getByText('Pending User Payment')).toBeInTheDocument();
    });

    it('should render all phase sections', () => {
      render(<JobStatusTracker {...defaultProps} />);
      
      expect(screen.getByText('Initiation')).toBeInTheDocument();
      expect(screen.getByText('Payment')).toBeInTheDocument();
      expect(screen.getByText('Service')).toBeInTheDocument();
      expect(screen.getByText('Complete')).toBeInTheDocument();
    });

    it('should display progress percentage', () => {
      render(<JobStatusTracker {...defaultProps} />);
      
      // For PENDING_USER_PAYMENT, we're in the 2nd phase (Payment), so 50% complete
      expect(screen.getByText('Progress:')).toBeInTheDocument();
      expect(screen.getByText('50%')).toBeInTheDocument();
    });
  });

  describe('Phase Status Logic', () => {
    it('should mark initiation phase as completed when in payment phase', () => {
      render(<JobStatusTracker {...defaultProps} currentStatus="PENDING_USER_PAYMENT" />);
      
      // Check that initiation steps are marked as completed by looking for the check mark
      const checkMarks = screen.getAllByText('✓');
      expect(checkMarks.length).toBeGreaterThan(0);
    });

    it('should show active phase with pulse animation', () => {
      render(<JobStatusTracker {...defaultProps} currentStatus="PAYMENT_IN_PROGRESS" />);
      
      // The payment phase should be active
      const paymentPhase = screen.getByText('Payment').parentElement;
      const phaseCircle = paymentPhase?.querySelector('.animate-pulse');
      expect(phaseCircle).toBeInTheDocument();
    });

    it('should handle completion status correctly', () => {
      render(<JobStatusTracker currentStatus="TASK_COMPLETED" transactionId="tx-123" />);
      
      // All phases should be completed (no pulse animation)
      expect(screen.queryByText('.animate-pulse')).not.toBeInTheDocument();
      
      // Progress should be 100%
      expect(screen.getByText('100%')).toBeInTheDocument();
    });

    it('should handle error states correctly', () => {
      render(<JobStatusTracker currentStatus="TASK_FAILED" transactionId="tx-123" />);
      
      // Should still show progress based on phase
      expect(screen.getByText('Current Status:')).toBeInTheDocument();
      expect(screen.getByText('Task Failed')).toBeInTheDocument();
    });
  });

  describe('Detailed Steps Display', () => {
    it('should show detailed steps for each phase', () => {
      render(<JobStatusTracker {...defaultProps} />);
      
      // Check for specific step names
      expect(screen.getByText('Task Requested')).toBeInTheDocument();
      expect(screen.getByText('Awaiting Payment')).toBeInTheDocument();
      expect(screen.getByText('Generating')).toBeInTheDocument();
      expect(screen.getByText('Delivered')).toBeInTheDocument();
    });

    it('should highlight current status step', () => {
      render(<JobStatusTracker currentStatus="IMAGE_GENERATING" transactionId="tx-123" />);
      
      // The "Generating" step should have special styling (ring)
      const generatingStep = screen.getByText('Generating');
      expect(generatingStep).toHaveClass('ring-blue-400', 'bg-blue-50');
    });

    it('should mark completed steps correctly', () => {
      render(<JobStatusTracker currentStatus="PAID" transactionId="tx-123" />);
      
      // Payment Link Sent, Awaiting Payment, Processing should be marked as completed
      const paymentLinkStep = screen.getByText('Payment Link Sent');
      const awaitingStep = screen.getByText('Awaiting Payment');
      const processingStep = screen.getByText('Processing');
      
      expect(paymentLinkStep).toHaveClass('font-medium');
      expect(awaitingStep).toHaveClass('font-medium');
      expect(processingStep).toHaveClass('font-medium');
    });
  });

  describe('Progress Calculation', () => {
    const testCases: Array<{ status: JobStatus; expectedProgress: string }> = [
      { status: 'TASK_REQUESTED', expectedProgress: '25%' },
      { status: 'PENDING_USER_PAYMENT', expectedProgress: '50%' },
      { status: 'IMAGE_GENERATING', expectedProgress: '75%' },
      { status: 'TASK_COMPLETED', expectedProgress: '100%' },
    ];

    testCases.forEach(({ status, expectedProgress }) => {
      it(`should show ${expectedProgress} progress for ${status}`, () => {
        render(<JobStatusTracker currentStatus={status} transactionId="tx-123" />);
        
        expect(screen.getByText(expectedProgress)).toBeInTheDocument();
      });
    });
  });

  describe('Visual Elements', () => {
    it('should render phase icons', () => {
      render(<JobStatusTracker {...defaultProps} />);
      
      // Check for phase icons - Payment phase should be active (showing icon)
      expect(screen.getByText('💳')).toBeInTheDocument(); // Payment (active)
      
      // Completed phases show checkmarks instead of icons
      const checkMarks = screen.getAllByText('✓');
      expect(checkMarks.length).toBeGreaterThan(0); // At least one completed phase
      
      // Pending phases show their icons
      expect(screen.getByText('🎨')).toBeInTheDocument(); // Service
      expect(screen.getByText('✅')).toBeInTheDocument(); // Complete
    });

    it('should render progress indicators', () => {
      render(<JobStatusTracker {...defaultProps} />);
      
      // Check for the colored dots
      const container = screen.getByText('Progress:').parentElement?.parentElement;
      const coloredDots = container?.querySelectorAll('.rounded-full');
      
      // Should have at least 4 colored dots (blue, purple, teal, green)
      expect(coloredDots?.length).toBeGreaterThanOrEqual(4);
    });

    it('should apply correct phase colors', () => {
      render(<JobStatusTracker currentStatus="IMAGE_GENERATING" transactionId="tx-123" />);
      
      // Service phase should be active with teal color
      const servicePhase = screen.getByText('Service');
      expect(servicePhase).toHaveClass('text-teal-600');
    });
  });

  describe('Edge Cases', () => {
    it('should handle unknown status gracefully', () => {
      // @ts-expect-error - Testing invalid status
      render(<JobStatusTracker currentStatus="INVALID_STATUS" transactionId="tx-123" />);
      
      // Should default to initiation phase (25%)
      expect(screen.getByText('25%')).toBeInTheDocument();
    });

    it('should handle all job statuses', () => {
      const allStatuses: JobStatus[] = [
        'TASK_REQUESTED', 'PLANNING_IN_PROGRESS', 'QUOTE_GENERATED', 'SERVICE_REFERENCE_CREATED',
        'PAYMENT_PENDING_USER_ACTION', 'ERROR_CREATING_INVOICE',
        'PENDING_USER_PAYMENT', 'PAYMENT_IN_PROGRESS', 'PAID', 'FAILED', 'UNKNOWN',
        'PAYMENT_CONFIRMED', 'PAYMENT_NOT_CONFIRMED', 'SERVICE_IN_PROGRESS', 'IMAGE_GENERATING',
        'IMAGE_UPLOADING', 'IMAGE_GENERATED_SUCCESSFULLY', 'IMAGE_GENERATION_FAILED',
        'ASSEMBLING_CONTENT', 'CONTENT_READY',
        'TASK_COMPLETED', 'TASK_FAILED',
        'TIMEOUT', 'CANCELLED', 'REFUND_PENDING', 'REFUNDED',
      ];

      allStatuses.forEach(status => {
        const { container } = render(<JobStatusTracker currentStatus={status} transactionId="tx-123" />);
        
        // Should render without errors
        expect(container).toBeTruthy();
        
        // Clean up for next iteration
        container.remove();
      });
    });

    it('should handle very long transaction IDs', () => {
      const longId = 'tx-very-long-transaction-id-that-might-overflow-the-container-1234567890';
      render(<JobStatusTracker currentStatus="PENDING_USER_PAYMENT" transactionId={longId} />);
      
      const idElement = screen.getByText(longId);
      expect(idElement).toBeInTheDocument();
      expect(idElement).toHaveClass('break-all'); // Should have word break styling
    });
  });

  describe('Responsive Design', () => {
    it('should have responsive text sizes', () => {
      render(<JobStatusTracker {...defaultProps} />);
      
      // Check for responsive classes
      const title = screen.getByText('Job Progress Tracker');
      expect(title).toHaveClass('text-xl', 'sm:text-2xl');
      
      // Check the transaction text has responsive classes
      const transactionText = screen.getByText('tx-test-123');
      expect(transactionText).toHaveClass('text-xs', 'sm:text-sm');
    });

    it('should have responsive phase circles', () => {
      render(<JobStatusTracker {...defaultProps} />);
      
      // Find the active phase circle (Payment phase with 💳 icon)
      const paymentIcon = screen.getByText('💳');
      const phaseCircle = paymentIcon.closest('div[class*="rounded-full"]');
      
      expect(phaseCircle).toBeInTheDocument();
      expect(phaseCircle).toHaveClass('w-12', 'h-12', 'sm:w-16', 'sm:h-16');
    });
  });
});