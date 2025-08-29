'use client'

import React from 'react'
import { motion } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { 
  TrendingUp, 
  TrendingDown, 
  Activity, 
  Clock, 
  Users, 
  Workflow,
  DollarSign,
  AlertTriangle,
  CheckCircle
} from 'lucide-react'

import { AgentEcosystemState } from '@/lib/types/dashboard'
import { formatCurrency, formatPercentage, formatDuration } from '@/lib/utils'

interface SystemMetricsOverviewProps {
  ecosystemState: AgentEcosystemState
  isRealTime: boolean
}

export default function SystemMetricsOverview({ ecosystemState, isRealTime }: SystemMetricsOverviewProps) {
  const { systemMetrics, agents, workflows } = ecosystemState

  // Calculate additional metrics
  const agentStatusDistribution = Object.values(agents).reduce((acc, agent) => {
    acc[agent.status] = (acc[agent.status] || 0) + 1
    return acc
  }, {} as Record<string, number>)

  const workflowStatusDistribution = Object.values(workflows).reduce((acc, workflow) => {
    const status = workflow.progress.overall === 100 ? 'completed' : 
                   workflow.progress.overall > 0 ? 'active' : 'pending'
    acc[status] = (acc[status] || 0) + 1
    return acc
  }, {} as Record<string, number>)

  const averageAgentWorkload = Object.values(agents).reduce((sum, agent) => 
    sum + agent.currentWorkload, 0) / Object.keys(agents).length

  const metrics = [
    {
      title: 'Total Agents',
      value: systemMetrics.totalAgents,
      change: '+12%',
      trend: 'up' as const,
      icon: Users,
      description: 'Active agents in ecosystem'
    },
    {
      title: 'Active Workflows',
      value: systemMetrics.activeWorkflows,
      change: '+8%',
      trend: 'up' as const,
      icon: Workflow,
      description: 'Currently running workflows'
    },
    {
      title: 'Transaction Volume',
      value: formatCurrency(systemMetrics.totalTransactionVolume),
      change: '+23%',
      trend: 'up' as const,
      icon: DollarSign,
      description: 'Total processed volume'
    },
    {
      title: 'Success Rate',
      value: formatPercentage(100 - systemMetrics.errorRate),
      change: '+2.1%',
      trend: 'up' as const,
      icon: CheckCircle,
      description: 'Overall system success rate'
    },
    {
      title: 'Avg Response Time',
      value: formatDuration(Object.values(agents).reduce((sum, agent) => 
        sum + agent.averageResponseTime, 0) / Object.keys(agents).length),
      change: '-15%',
      trend: 'down' as const,
      icon: Clock,
      description: 'Average agent response time'
    },
    {
      title: 'System Uptime',
      value: formatDuration(systemMetrics.systemUptime),
      change: '+0.2%',
      trend: 'up' as const,
      icon: Activity,
      description: 'Continuous operation time'
    }
  ]

  return (
    <div className="space-y-6">
      {/* Real-time indicator */}
      {isRealTime && (
        <div className="flex items-center space-x-2 text-sm text-muted-foreground">
          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
          <span>Live data - updates every 5 seconds</span>
        </div>
      )}

      {/* Main Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {metrics.map((metric, index) => (
          <motion.div
            key={metric.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: index * 0.1 }}
          >
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {metric.title}
                </CardTitle>
                <metric.icon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold mb-1">{metric.value}</div>
                <div className="flex items-center space-x-2 text-xs">
                  <div className={`flex items-center space-x-1 ${
                    metric.trend === 'up' ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {metric.trend === 'up' ? (
                      <TrendingUp className="h-3 w-3" />
                    ) : (
                      <TrendingDown className="h-3 w-3" />
                    )}
                    <span>{metric.change}</span>
                  </div>
                  <span className="text-muted-foreground">vs last period</span>
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  {metric.description}
                </p>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Agent Status Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Users className="h-5 w-5" />
              <span>Agent Status Distribution</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {Object.entries(agentStatusDistribution).map(([status, count]) => (
              <div key={status} className="space-y-2">
                <div className="flex justify-between items-center">
                  <div className="flex items-center space-x-2">
                    <Badge 
                      variant={status === 'online' ? 'default' : 
                              status === 'busy' ? 'secondary' : 
                              status === 'offline' ? 'outline' : 'destructive'}
                      className="capitalize"
                    >
                      {status}
                    </Badge>
                    <span className="text-sm">{count} agents</span>
                  </div>
                  <span className="text-sm text-muted-foreground">
                    {formatPercentage((count / systemMetrics.totalAgents) * 100)}
                  </span>
                </div>
                <Progress 
                  value={(count / systemMetrics.totalAgents) * 100} 
                  className="h-2"
                />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Workflow className="h-5 w-5" />
              <span>Workflow Status Distribution</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {Object.entries(workflowStatusDistribution).map(([status, count]) => (
              <div key={status} className="space-y-2">
                <div className="flex justify-between items-center">
                  <div className="flex items-center space-x-2">
                    <Badge 
                      variant={status === 'completed' ? 'default' : 
                              status === 'active' ? 'secondary' : 'outline'}
                      className="capitalize"
                    >
                      {status}
                    </Badge>
                    <span className="text-sm">{count} workflows</span>
                  </div>
                  <span className="text-sm text-muted-foreground">
                    {formatPercentage((count / (systemMetrics.activeWorkflows + systemMetrics.completedWorkflows)) * 100)}
                  </span>
                </div>
                <Progress 
                  value={(count / (systemMetrics.activeWorkflows + systemMetrics.completedWorkflows)) * 100} 
                  className="h-2"
                />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* System Health Indicators */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Activity className="h-5 w-5" />
            <span>System Health</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-sm">Average Agent Workload</span>
                <span className="text-sm font-medium">{formatPercentage(averageAgentWorkload)}</span>
              </div>
              <Progress value={averageAgentWorkload} className="h-2" />
              <p className="text-xs text-muted-foreground">
                Optimal range: 60-80%
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-sm">Error Rate</span>
                <span className="text-sm font-medium">{formatPercentage(systemMetrics.errorRate)}</span>
              </div>
              <Progress 
                value={systemMetrics.errorRate} 
                className="h-2"
              />
              <p className="text-xs text-muted-foreground">
                Target: &lt; 5%
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-sm">Workflow Completion Rate</span>
                <span className="text-sm font-medium">
                  {formatPercentage((systemMetrics.completedWorkflows / 
                    (systemMetrics.activeWorkflows + systemMetrics.completedWorkflows + systemMetrics.failedWorkflows)) * 100)}
                </span>
              </div>
              <Progress 
                value={(systemMetrics.completedWorkflows / 
                  (systemMetrics.activeWorkflows + systemMetrics.completedWorkflows + systemMetrics.failedWorkflows)) * 100} 
                className="h-2"
              />
              <p className="text-xs text-muted-foreground">
                Target: &gt; 90%
              </p>
            </div>
          </div>

          {/* Alerts and Warnings */}
          <div className="mt-6">
            <h4 className="text-sm font-medium mb-3">System Alerts</h4>
            <div className="space-y-2">
              {systemMetrics.errorRate > 5 && (
                <div className="flex items-center space-x-2 p-3 bg-red-50 dark:bg-red-900/20 rounded-lg">
                  <AlertTriangle className="h-4 w-4 text-red-600" />
                  <span className="text-sm">Error rate above threshold ({formatPercentage(systemMetrics.errorRate)})</span>
                </div>
              )}
              
              {averageAgentWorkload > 85 && (
                <div className="flex items-center space-x-2 p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
                  <AlertTriangle className="h-4 w-4 text-yellow-600" />
                  <span className="text-sm">High agent workload detected ({formatPercentage(averageAgentWorkload)})</span>
                </div>
              )}

              {agentStatusDistribution.offline > 1 && (
                <div className="flex items-center space-x-2 p-3 bg-orange-50 dark:bg-orange-900/20 rounded-lg">
                  <AlertTriangle className="h-4 w-4 text-orange-600" />
                  <span className="text-sm">{agentStatusDistribution.offline} agents currently offline</span>
                </div>
              )}

              {systemMetrics.errorRate <= 5 && averageAgentWorkload <= 85 && agentStatusDistribution.offline <= 1 && (
                <div className="flex items-center space-x-2 p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                  <CheckCircle className="h-4 w-4 text-green-600" />
                  <span className="text-sm">All systems operating normally</span>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
} 