'use client'

import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { motion } from 'framer-motion'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { TooltipProvider } from '@/components/ui/tooltip'
import {
  Activity,
  Users,
  Workflow,
  CreditCard,
  Settings,
  RefreshCw,
  Network,
  Zap,
  TrendingUp,
  DollarSign
} from 'lucide-react'

import { AgentEcosystemState } from '@/lib/types/dashboard'
import { convertLiveDataToDashboard } from '@/lib/dashboardAdapter'
import { formatCurrency, formatPercentage, formatRelativeTime } from '@/lib/utils'

// Import our dashboard components
import SystemMetricsOverview from '@/components/dashboard/SystemMetricsOverview'
import PlaceholderPanel from '@/components/dashboard/PlaceholderPanel'
import TransactionStatusTable, { TransactionRecord } from '../../components/dashboard/TransactionStatusTable'

// Memoized components to prevent unnecessary re-renders
const MemoizedSystemMetricsOverview = React.memo(SystemMetricsOverview)
const MemoizedPlaceholderPanel = React.memo(PlaceholderPanel)
const MemoizedTransactionStatusTable = React.memo(TransactionStatusTable)

export default function DashboardPage() {
  const [ecosystemState, setEcosystemState] = useState<AgentEcosystemState | null>(null)
  const [loading, setLoading] = useState(true)
  const [isBackgroundRefreshing, setIsBackgroundRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isRealTimeEnabled, setIsRealTimeEnabled] = useState(true)
  const [transactionData, setTransactionData] = useState<TransactionRecord[]>([])
  const [activeTab, setActiveTab] = useState('overview')

  // Memoized data processing to prevent unnecessary calculations
  const fetchLiveData = useCallback(async (isInitialLoad = false) => {
    try {
      // Only show full loading state on initial load
      if (isInitialLoad) {
        setLoading(true)
      } else {
        setIsBackgroundRefreshing(true)
      }
      setError(null)
      
      const response = await fetch('/api/dashboard/live-data')
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }
      
      const liveData = await response.json()
      console.log('Live data received:', liveData)
      
      // Parse transaction dates from ISO strings back to Date objects
      const transactions = liveData.transactions?.map((transaction: TransactionRecord) => ({
        ...transaction,
        createdAt: new Date(transaction.createdAt),
        updatedAt: new Date(transaction.updatedAt),
        lastStatusChange: new Date(transaction.lastStatusChange),
      })) || [];
      
      // Only update transaction data if it has actually changed
      setTransactionData(prevData => {
        const hasChanged = JSON.stringify(prevData.map((t: TransactionRecord) => ({
          id: t.transactionId,
          status: t.jobStatus,
          updated: t.updatedAt.getTime()
        }))) !== JSON.stringify(transactions.map((t: TransactionRecord) => ({
          id: t.transactionId,
          status: t.jobStatus,
          updated: t.updatedAt.getTime()
        })));
        
        return hasChanged ? transactions : prevData;
      });
      
      // Parse other dates in the live data  
      const parsedLiveData = {
        ...liveData,
        lastUpdated: new Date(liveData.lastUpdated),
        // Parse dates in workflows and connections if they exist
        completedWorkflows: liveData.completedWorkflows?.map((workflow: Record<string, unknown>) => ({
          ...workflow,
          createdAt: new Date(workflow.createdAt as string),
          updatedAt: new Date(workflow.updatedAt as string),
          completedAt: workflow.completedAt ? new Date(workflow.completedAt as string) : undefined,
          steps: (workflow.steps as Array<Record<string, unknown>>)?.map((step: Record<string, unknown>) => ({
            ...step,
            timestamp: new Date(step.timestamp as string)
          })) || []
        })) || [],
        activeWorkflows: Object.fromEntries(
          Object.entries(liveData.activeWorkflows || {}).map(([id, workflow]) => [
            id,
            {
              ...(workflow as Record<string, unknown>),
              createdAt: new Date((workflow as Record<string, unknown>).createdAt as string),
              updatedAt: new Date((workflow as Record<string, unknown>).updatedAt as string),
              completedAt: (workflow as Record<string, unknown>).completedAt ? 
                new Date((workflow as Record<string, unknown>).completedAt as string) : undefined,
              steps: ((workflow as Record<string, unknown>).steps as Array<Record<string, unknown>>)?.map((step: Record<string, unknown>) => ({
                ...step,
                timestamp: new Date(step.timestamp as string)
              })) || []
            }
          ])
        ),
        mcpConnections: Object.fromEntries(
          Object.entries(liveData.mcpConnections || {}).map(([id, conn]) => [
            id,
            {
              ...(conn as Record<string, unknown>),
              connectedAt: new Date((conn as Record<string, unknown>).connectedAt as string),
              lastActivity: new Date((conn as Record<string, unknown>).lastActivity as string)
            }
          ])
        )
      };
      
      const ecosystemData = convertLiveDataToDashboard(parsedLiveData)
      
      // Only update ecosystem state if it has actually changed
      setEcosystemState(prevState => {
        if (!prevState) return ecosystemData;
        
        const hasChanged = prevState.lastUpdated.getTime() !== ecosystemData.lastUpdated.getTime() ||
          Object.keys(prevState.agents).length !== Object.keys(ecosystemData.agents).length ||
          Object.keys(prevState.workflows).length !== Object.keys(ecosystemData.workflows).length;
        
        return hasChanged ? ecosystemData : prevState;
      });
    } catch (err) {
      console.error('Error fetching live data:', err)
      setError(err instanceof Error ? err.message : 'Failed to fetch dashboard data')
    } finally {
      setLoading(false)
      setIsBackgroundRefreshing(false)
    }
  }, []) // Empty dependency array since this function doesn't depend on any state

  // Initial data load
  useEffect(() => {
    fetchLiveData(true); // Pass true to indicate this is initial load
  }, [fetchLiveData]);

  // Real-time data updates
  useEffect(() => {
    if (!isRealTimeEnabled) return

    const interval = setInterval(() => {
      fetchLiveData(false); // Background refresh, not initial load
    }, 5000) // Update every 5 seconds

    return () => clearInterval(interval)
  }, [isRealTimeEnabled, fetchLiveData])

  // Manual refresh with useCallback to prevent re-renders
  const handleRefresh = useCallback(async () => {
    await fetchLiveData(false); // Manual refresh, not initial load
  }, [fetchLiveData])

  // Memoized summary statistics to prevent unnecessary calculations
  const summaryStats = useMemo(() => {
    if (!ecosystemState) return {
      totalAgents: 0,
      activeAgents: 0,
      activeWorkflows: 0,
      totalVolume: 0,
      successRate: 0
    };

    return {
      totalAgents: Object.keys(ecosystemState.agents).length,
      activeAgents: Object.values(ecosystemState.agents).filter(a => a.status === 'online' || a.status === 'busy').length,
      activeWorkflows: Object.values(ecosystemState.workflows).filter(w => w.progress.overall < 100).length,
      totalVolume: ecosystemState.systemMetrics.totalTransactionVolume,
      successRate: Object.values(ecosystemState.agents).reduce((sum, agent) => sum + agent.successRate, 0) / Object.keys(ecosystemState.agents).length
    };
  }, [ecosystemState])

  // Memoized sorted transactions - newest first (descending order by lastStatusChange)
  const sortedTransactions = useMemo(() => {
    return [...transactionData].sort((a, b) => {
      // Sort by lastStatusChange (the field displayed in "Last Updated" column) 
      // Ensure we're working with proper Date objects
      const dateA = a.lastStatusChange instanceof Date ? a.lastStatusChange : new Date(a.lastStatusChange);
      const dateB = b.lastStatusChange instanceof Date ? b.lastStatusChange : new Date(b.lastStatusChange);
      
      // Sort in descending order (newest first)
      return dateB.getTime() - dateA.getTime();
    });
  }, [transactionData])

  // Show loading state
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 mx-auto"></div>
          <p className="mt-2 text-gray-600">Loading dashboard data...</p>
        </div>
      </div>
    )
  }

  // Show error state
  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600 mb-4">Error: {error}</p>
          <button
            onClick={() => fetchLiveData(false)}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  if (!ecosystemState) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600">No dashboard data available</p>
          <button
            onClick={() => fetchLiveData(false)}
            className="mt-2 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Load Data
          </button>
        </div>
      </div>
    )
  }

  return (
    <TooltipProvider>
      <div className="min-h-screen bg-background p-4 md:p-6 lg:p-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-8">
          <div className="flex items-center space-x-4 mb-4 md:mb-0">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.5 }}
              className="w-12 h-12 bg-gradient-to-br from-primary to-primary/60 rounded-xl flex items-center justify-center"
            >
              <Network className="w-6 h-6 text-primary-foreground" />
            </motion.div>
            <div>
              <h1 className="text-3xl font-bold text-foreground">
                Fluxo-V3 Dashboard
              </h1>
              <p className="text-muted-foreground">
                AI Agent Payment Framework - Multi-Agent Ecosystem
              </p>
            </div>
          </div>
          
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <Switch
                checked={isRealTimeEnabled}
                onCheckedChange={setIsRealTimeEnabled}
                id="real-time"
                data-testid="real-time-switch"
              />
              <label htmlFor="real-time" className="text-sm font-medium">
                Real-time Updates
              </label>
            </div>
            
            <Button
              onClick={handleRefresh}
              variant="outline"
              size="sm"
              className="flex items-center space-x-2"
            >
              <RefreshCw className={`w-4 h-4 ${isBackgroundRefreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </Button>
            
            {isBackgroundRefreshing && (
              <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
                <span>Updating...</span>
              </div>
            )}
          </div>
        </div>

        {/* System Status Bar */}
        <Card className="mb-8" data-testid="card">
          <CardContent className="p-6">
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-blue-100 dark:bg-blue-900/20 rounded-lg">
                  <Users className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Active Agents</p>
                  <p className="text-2xl font-bold">
                    {summaryStats.activeAgents}/{summaryStats.totalAgents}
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-3">
                <div className="p-2 bg-green-100 dark:bg-green-900/20 rounded-lg">
                  <Workflow className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Active Workflows</p>
                  <p className="text-2xl font-bold">{summaryStats.activeWorkflows}</p>
                </div>
              </div>

              <div className="flex items-center space-x-3">
                <div className="p-2 bg-purple-100 dark:bg-purple-900/20 rounded-lg">
                  <DollarSign className="w-5 h-5 text-purple-600" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total Volume</p>
                  <p className="text-2xl font-bold">{formatCurrency(summaryStats.totalVolume)}</p>
                </div>
              </div>

              <div className="flex items-center space-x-3">
                <div className="p-2 bg-yellow-100 dark:bg-yellow-900/20 rounded-lg">
                  <TrendingUp className="w-5 h-5 text-yellow-600" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Success Rate</p>
                  <p className="text-2xl font-bold">{formatPercentage(summaryStats.successRate)}</p>
                </div>
              </div>

              <div className="flex items-center space-x-3">
                <div className={`p-2 rounded-lg ${
                  ecosystemState.connectionStatus === 'connected' 
                    ? 'bg-green-100 dark:bg-green-900/20' 
                    : 'bg-red-100 dark:bg-red-900/20'
                }`}>
                  <Activity className={`w-5 h-5 ${
                    ecosystemState.connectionStatus === 'connected' 
                      ? 'text-green-600' 
                      : 'text-red-600'
                  }`} />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">System Status</p>
                  <Badge variant={ecosystemState.connectionStatus === 'connected' ? 'default' : 'destructive'}>
                    {ecosystemState.connectionStatus}
                  </Badge>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Main Dashboard Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-2 md:grid-cols-6 lg:w-auto lg:grid-cols-6" data-testid="tabs-list">
            <TabsTrigger value="overview" className="flex items-center space-x-2" data-testid="tab-trigger-overview">
              <Activity className="w-4 h-4" />
              <span className="hidden sm:inline">Overview</span>
            </TabsTrigger>
            <TabsTrigger value="agents" className="flex items-center space-x-2" data-testid="tab-trigger-agents">
              <Users className="w-4 h-4" />
              <span className="hidden sm:inline">Agents</span>
            </TabsTrigger>
            <TabsTrigger value="workflows" className="flex items-center space-x-2" data-testid="tab-trigger-workflows">
              <Workflow className="w-4 h-4" />
              <span className="hidden sm:inline">Workflows</span>
            </TabsTrigger>
            <TabsTrigger value="transactions" className="flex items-center space-x-2" data-testid="tab-trigger-transactions">
              <CreditCard className="w-4 h-4" />
              <span className="hidden sm:inline">Transactions</span>
            </TabsTrigger>
            <TabsTrigger value="integrations" className="flex items-center space-x-2" data-testid="tab-trigger-integrations">
              <Settings className="w-4 h-4" />
              <span className="hidden sm:inline">Integrations</span>
            </TabsTrigger>
            <TabsTrigger value="future" className="flex items-center space-x-2" data-testid="tab-trigger-future">
              <Zap className="w-4 h-4" />
              <span className="hidden sm:inline">Future</span>
            </TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6" data-testid="tab-content-overview">
            <MemoizedSystemMetricsOverview 
              ecosystemState={ecosystemState}
              isRealTime={isRealTimeEnabled}
            />
          </TabsContent>

          {/* Agent Network Tab */}
          <TabsContent value="agents" className="space-y-6" data-testid="tab-content-agents">
            <MemoizedPlaceholderPanel 
              ecosystemState={ecosystemState}
              isRealTime={isRealTimeEnabled}
              title="Agent Network Visualization"
              description="Real-time agent connectivity and status monitoring"
              features={[
                "Interactive Network Graph",
                "Agent Status Monitoring", 
                "Communication Flow Tracking",
                "Performance Analytics",
                "Connection Health Metrics",
                "Authentication Status"
              ]}
            />
          </TabsContent>

          {/* Workflow Orchestration Tab */}
          <TabsContent value="workflows" className="space-y-6" data-testid="tab-content-workflows">
            <MemoizedPlaceholderPanel 
              ecosystemState={ecosystemState}
              isRealTime={isRealTimeEnabled}
              title="Workflow Orchestration"
              description="Multi-agent workflow management and coordination"
              features={[
                "Social Media Campaign Flows",
                "Agent-to-Agent Transactions", 
                "Budget Negotiation Interface",
                "Payment Distribution Tracking",
                "Verification Workflows",
                "Progress Monitoring"
              ]}
            />
          </TabsContent>

          {/* Transaction Reporting Tab */}
          <TabsContent value="transactions" className="space-y-6" data-testid="tab-content-transactions">
            <MemoizedTransactionStatusTable 
              transactions={sortedTransactions}
            />
          </TabsContent>

          {/* System Integration Tab */}
          <TabsContent value="integrations" className="space-y-6" data-testid="tab-content-integrations">
            <MemoizedPlaceholderPanel 
              ecosystemState={ecosystemState}
              isRealTime={isRealTimeEnabled}
              title="System Integration"
              description="Agent onboarding and platform connectivity"
              features={[
                "New Agent Onboarding",
                "Service Registry", 
                "Protocol Compatibility",
                "Scalability Metrics",
                "API Management",
                "Security Monitoring"
              ]}
            />
          </TabsContent>

          {/* Future Capabilities Tab */}
          <TabsContent value="future" className="space-y-6" data-testid="tab-content-future">
            <MemoizedPlaceholderPanel 
              ecosystemState={ecosystemState}
              isRealTime={isRealTimeEnabled}
              title="Future Capabilities"
              description="Advanced AI governance and scaling potential"
              features={[
                "Advanced Negotiation",
                "Multi-Party Workflows", 
                "Dispute Resolution",
                "AI Governance",
                "Cross-Platform Integration",
                "Enterprise Scaling"
              ]}
            />
          </TabsContent>
        </Tabs>

        {/* Footer */}
        <div className="mt-12 pt-8 border-t border-border">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between text-sm text-muted-foreground">
            <p>
              Last updated: {formatRelativeTime(ecosystemState.lastUpdated)}
            </p>
            <p>
              Fluxo-V3 AI Agent Payment Framework - Demo Dashboard
            </p>
          </div>
        </div>
      </div>
    </TooltipProvider>
  )
} 