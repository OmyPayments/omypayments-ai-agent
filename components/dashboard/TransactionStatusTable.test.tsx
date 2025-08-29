import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import TransactionStatusTable, { TransactionRecord, JobStatus } from './TransactionStatusTable';

// Mock JobStatusTracker component
vi.mock('./JobStatusTracker', () => ({
  default: ({ currentStatus, transactionId }: { currentStatus: string; transactionId: string }) => (
    <div data-testid="job-status-tracker">
      Job Status Tracker - Status: {currentStatus}, ID: {transactionId}
    </div>
  ),
}));

// Mock localStorage
const localStorageMock = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
  length: 0,
  key: vi.fn(),
};
Object.defineProperty(window, 'localStorage', {
  value: localStorageMock,
  writable: true,
});

// Helper function to create mock transaction
function createMockTransaction(overrides?: Partial<TransactionRecord>): TransactionRecord {
  const now = new Date();
  return {
    agentId: 'agent-123',
    agentName: 'Test Agent',
    transactionId: 'tx-123',
    jobStatus: 'PENDING_USER_PAYMENT' as JobStatus,
    amount: 500, // 5.00 USD in cents
    description: 'Test image generation',
    createdAt: new Date(now.getTime() - 3600000), // 1 hour ago
    updatedAt: new Date(now.getTime() - 1800000), // 30 minutes ago
    lastStatusChange: new Date(now.getTime() - 900000), // 15 minutes ago
    ...overrides,
  };
}

describe('TransactionStatusTable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorageMock.getItem.mockReturnValue(null);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Rendering', () => {
    it('should render empty state when no transactions', () => {
      render(<TransactionStatusTable transactions={[]} />);
      
      expect(screen.getByText('No transactions found')).toBeInTheDocument();
      expect(screen.getByText('Create a demo workflow to see transaction tracking in action')).toBeInTheDocument();
    });

    it('should render table with transactions', () => {
      const transactions = [
        createMockTransaction({ 
          transactionId: 'tx-1',
          agentName: 'Agent Alpha',
          jobStatus: 'PENDING_USER_PAYMENT',
        }),
        createMockTransaction({ 
          transactionId: 'tx-2',
          agentName: 'Agent Beta',
          jobStatus: 'IMAGE_GENERATING',
        }),
      ];

      render(<TransactionStatusTable transactions={transactions} />);
      
      expect(screen.getByText('Agent Alpha')).toBeInTheDocument();
      expect(screen.getByText('Agent Beta')).toBeInTheDocument();
      expect(screen.getByText('tx-1')).toBeInTheDocument();
      expect(screen.getByText('tx-2')).toBeInTheDocument();
      expect(screen.getByText('Showing 2 transactions')).toBeInTheDocument();
    });

    it('should render refresh button when onRefresh is provided', () => {
      const onRefresh = vi.fn();
      render(<TransactionStatusTable transactions={[]} onRefresh={onRefresh} />);
      
      const refreshButton = screen.getByRole('button', { name: /refresh/i });
      expect(refreshButton).toBeInTheDocument();
      
      fireEvent.click(refreshButton);
      expect(onRefresh).toHaveBeenCalledTimes(1);
    });

    it('should not render refresh button when onRefresh is not provided', () => {
      render(<TransactionStatusTable transactions={[]} />);
      
      expect(screen.queryByRole('button', { name: /refresh/i })).not.toBeInTheDocument();
    });
  });

  describe('Status Display', () => {
    it('should format job status correctly', () => {
      const transaction = createMockTransaction({ 
        jobStatus: 'PAYMENT_IN_PROGRESS',
      });

      render(<TransactionStatusTable transactions={[transaction]} />);
      
      expect(screen.getByText('Payment In Progress')).toBeInTheDocument();
    });

    it('should display correct phase for different statuses', () => {
      const transactions = [
        createMockTransaction({ transactionId: 'tx-1', jobStatus: 'TASK_REQUESTED' }),
        createMockTransaction({ transactionId: 'tx-2', jobStatus: 'PENDING_USER_PAYMENT' }),
        createMockTransaction({ transactionId: 'tx-3', jobStatus: 'IMAGE_GENERATING' }),
        createMockTransaction({ transactionId: 'tx-4', jobStatus: 'TASK_COMPLETED' }),
      ];

      render(<TransactionStatusTable transactions={transactions} />);
      
      expect(screen.getByText('1. Initiation')).toBeInTheDocument();
      expect(screen.getByText('3. Payment Processing')).toBeInTheDocument();
      expect(screen.getByText('4. Service Delivery')).toBeInTheDocument();
      expect(screen.getByText('6. Completion')).toBeInTheDocument();
    });

    it('should apply correct status colors', () => {
      const transactions = [
        createMockTransaction({ transactionId: 'tx-1', jobStatus: 'PAID' }),
        createMockTransaction({ transactionId: 'tx-2', jobStatus: 'FAILED' }),
        createMockTransaction({ transactionId: 'tx-3', jobStatus: 'PENDING_USER_PAYMENT' }),
      ];

      render(<TransactionStatusTable transactions={transactions} />);
      
      const paidBadge = screen.getByText('Paid');
      expect(paidBadge).toHaveClass('bg-green-100', 'text-green-800');
      
      const failedBadge = screen.getByText('Failed');
      expect(failedBadge).toHaveClass('bg-red-100', 'text-red-800');
      
      const pendingBadge = screen.getByText('Pending User Payment');
      expect(pendingBadge).toHaveClass('bg-yellow-100', 'text-yellow-800');
    });
  });

  describe('Formatting', () => {
    it('should format currency correctly', () => {
      const transaction = createMockTransaction({ 
        amount: 1500, // $15.00
      });

      render(<TransactionStatusTable transactions={[transaction]} />);
      
      expect(screen.getByText('$15.00')).toBeInTheDocument();
    });

    it('should format relative time correctly', () => {
      const transaction = createMockTransaction({ 
        lastStatusChange: new Date(Date.now() - 300000), // 5 minutes ago
      });

      render(<TransactionStatusTable transactions={[transaction]} />);
      
      // The formatRelativeTime function returns "5m ago" for 5 minutes
      expect(screen.getByText('5m ago')).toBeInTheDocument();
    });

    it('should truncate long descriptions', () => {
      const longDescription = 'This is a very long description that should be truncated because it exceeds the maximum width allowed for the description column in the table';
      const transaction = createMockTransaction({ 
        description: longDescription,
      });

      render(<TransactionStatusTable transactions={[transaction]} />);
      
      const descriptionElement = screen.getByText(longDescription);
      expect(descriptionElement).toHaveClass('truncate');
    });
  });

  describe('Expansion and JobStatusTracker', () => {
    it('should expand and collapse rows on click', async () => {
      const transaction = createMockTransaction();
      render(<TransactionStatusTable transactions={[transaction]} />);
      
      // Initially, JobStatusTracker should not be visible
      expect(screen.queryByTestId('job-status-tracker')).not.toBeInTheDocument();
      
      // Click on the row
      const row = screen.getByText('Test Agent').closest('tr');
      fireEvent.click(row!);
      
      // JobStatusTracker should now be visible
      await waitFor(() => {
        expect(screen.getByTestId('job-status-tracker')).toBeInTheDocument();
        expect(screen.getByText(/Job Status Tracker - Status: PENDING_USER_PAYMENT/)).toBeInTheDocument();
      });
      
      // Click again to collapse
      fireEvent.click(row!);
      
      // JobStatusTracker should be hidden again
      await waitFor(() => {
        expect(screen.queryByTestId('job-status-tracker')).not.toBeInTheDocument();
      });
    });

    it('should expand via Track button', async () => {
      const transaction = createMockTransaction();
      render(<TransactionStatusTable transactions={[transaction]} />);
      
      const trackButton = screen.getByRole('button', { name: /track/i });
      fireEvent.click(trackButton);
      
      await waitFor(() => {
        expect(screen.getByTestId('job-status-tracker')).toBeInTheDocument();
      });
      
      // Button text should change to Hide
      expect(screen.getByRole('button', { name: /hide/i })).toBeInTheDocument();
    });

    it('should persist expanded state in localStorage', async () => {
      const transaction = createMockTransaction({ transactionId: 'tx-persist' });
      render(<TransactionStatusTable transactions={[transaction]} />);
      
      const trackButton = screen.getByRole('button', { name: /track/i });
      fireEvent.click(trackButton);
      
      await waitFor(() => {
        expect(localStorageMock.setItem).toHaveBeenCalledWith('expandedJobTracker', 'tx-persist');
      });
      
      // Click again to collapse
      fireEvent.click(trackButton);
      
      await waitFor(() => {
        expect(localStorageMock.removeItem).toHaveBeenCalledWith('expandedJobTracker');
      });
    });

    it('should restore expanded state from localStorage on mount', () => {
      localStorageMock.getItem.mockReturnValue('tx-stored');
      
      const transactions = [
        createMockTransaction({ transactionId: 'tx-stored' }),
        createMockTransaction({ transactionId: 'tx-other' }),
      ];
      
      render(<TransactionStatusTable transactions={transactions} />);
      
      // The stored transaction should be expanded
      expect(screen.getByTestId('job-status-tracker')).toBeInTheDocument();
      expect(screen.getByText(/Job Status Tracker - Status: PENDING_USER_PAYMENT, ID: tx-stored/)).toBeInTheDocument();
    });

    it('should clear expanded state if transaction no longer exists', async () => {
      localStorageMock.getItem.mockReturnValue('tx-removed');
      
      const { rerender } = render(
        <TransactionStatusTable transactions={[createMockTransaction({ transactionId: 'tx-exists' })]} />
      );
      
      // Transaction 'tx-removed' doesn't exist, so it should be cleared
      await waitFor(() => {
        expect(localStorageMock.removeItem).toHaveBeenCalledWith('expandedJobTracker');
      });
      
      // Re-render with the removed transaction to ensure it stays cleared
      rerender(
        <TransactionStatusTable transactions={[createMockTransaction({ transactionId: 'tx-removed' })]} />
      );
      
      // The transaction should not be expanded even though it now exists
      expect(screen.queryByTestId('job-status-tracker')).not.toBeInTheDocument();
    });
  });

  describe('Memoization', () => {
    it('should not re-render when props are the same', () => {
      const onRefresh = vi.fn();
      const transactions = [createMockTransaction()];
      
      const { rerender } = render(
        <TransactionStatusTable transactions={transactions} onRefresh={onRefresh} />
      );
      
      // Create a spy on console.log to track renders (if the component logs)
      const consoleLogSpy = vi.spyOn(console, 'log');
      
      // Re-render with same props
      rerender(
        <TransactionStatusTable transactions={transactions} onRefresh={onRefresh} />
      );
      
      // The component shouldn't have logged about clearing expanded state
      expect(consoleLogSpy).not.toHaveBeenCalledWith(
        expect.stringContaining('Expanded transaction')
      );
      
      consoleLogSpy.mockRestore();
    });

    it('should re-render when transactions change', () => {
      const transactions1 = [createMockTransaction({ jobStatus: 'PENDING_USER_PAYMENT' })];
      const transactions2 = [createMockTransaction({ jobStatus: 'PAID' })];
      
      const { rerender } = render(
        <TransactionStatusTable transactions={transactions1} />
      );
      
      expect(screen.getByText('Pending User Payment')).toBeInTheDocument();
      
      rerender(
        <TransactionStatusTable transactions={transactions2} />
      );
      
      expect(screen.queryByText('Pending User Payment')).not.toBeInTheDocument();
      expect(screen.getByText('Paid')).toBeInTheDocument();
    });
  });

  describe('Edge Cases', () => {
    it('should handle transactions with missing optional fields', () => {
      const transaction = createMockTransaction({
        paymentLink: undefined,
        imageUrl: undefined,
        errorMessage: undefined,
        processingTime: undefined,
      });

      render(<TransactionStatusTable transactions={[transaction]} />);
      
      // Should render without errors
      expect(screen.getByText('Test Agent')).toBeInTheDocument();
    });

    it('should handle all job status types', () => {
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

      const transactions = allStatuses.map((status, index) => 
        createMockTransaction({ 
          transactionId: `tx-${index}`,
          jobStatus: status,
        })
      );

      render(<TransactionStatusTable transactions={transactions} />);
      
      // All statuses should render without errors
      expect(screen.getByText(`Showing ${allStatuses.length} transactions`)).toBeInTheDocument();
    });

    it('should handle click event on Track button without propagation', () => {
      const transaction = createMockTransaction();
      render(<TransactionStatusTable transactions={[transaction]} />);
      
      // Track if JobStatusTracker is shown (which indicates row was clicked)
      expect(screen.queryByTestId('job-status-tracker')).not.toBeInTheDocument();
      
      // Click the track button
      const trackButton = screen.getByRole('button', { name: /track/i });
      fireEvent.click(trackButton);
      
      // JobStatusTracker should be shown
      expect(screen.getByTestId('job-status-tracker')).toBeInTheDocument();
      
      // Now hide it by clicking the Hide button
      const hideButton = screen.getByRole('button', { name: /hide/i });
      fireEvent.click(hideButton);
      
      // JobStatusTracker should be hidden
      expect(screen.queryByTestId('job-status-tracker')).not.toBeInTheDocument();
    });
  });
});