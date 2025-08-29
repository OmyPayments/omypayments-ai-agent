'use client'

import React from 'react'
import { motion } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { 
  Construction, 
  Zap, 
  Star,
  ArrowRight,
  Sparkles
} from 'lucide-react'

import { AgentEcosystemState } from '@/lib/types/dashboard'

interface PlaceholderPanelProps {
  ecosystemState: AgentEcosystemState
  isRealTime: boolean
  title: string
  description: string
  features: string[]
  comingSoon?: boolean
}

export default function PlaceholderPanel({ 
  ecosystemState, 
  isRealTime, 
  title, 
  description, 
  features,
  comingSoon = true 
}: PlaceholderPanelProps) {
  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="text-center space-y-4"
      >
        <div className="flex items-center justify-center space-x-3">
          <div className="p-3 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl">
            <Construction className="w-8 h-8 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-bold">{title}</h2>
            <p className="text-muted-foreground">{description}</p>
          </div>
        </div>
        
        {comingSoon && (
          <Badge variant="secondary" className="bg-gradient-to-r from-blue-100 to-purple-100 text-blue-700 dark:from-blue-900/20 dark:to-purple-900/20 dark:text-blue-300">
            <Sparkles className="w-3 h-3 mr-1" />
            Coming Soon - Advanced Features
          </Badge>
        )}
      </motion.div>

      {/* Feature Preview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {features.map((feature, index) => (
          <motion.div
            key={feature}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: index * 0.1 }}
          >
            <Card className="border-dashed border-2 border-muted-foreground/20 bg-muted/10">
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center space-x-2 text-sm">
                  <Star className="w-4 h-4 text-yellow-500" />
                  <span>{feature}</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="h-2 bg-muted rounded-full"></div>
                  <div className="h-2 bg-muted rounded-full w-3/4"></div>
                  <div className="h-2 bg-muted rounded-full w-1/2"></div>
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Preview</span>
                  <Zap className="w-4 h-4 text-blue-500" />
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Current System Stats Preview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Zap className="w-5 h-5" />
            <span>Current System Capabilities</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center space-y-2">
              <div className="text-2xl font-bold text-blue-600">
                {Object.keys(ecosystemState.agents).length}
              </div>
              <div className="text-sm text-muted-foreground">Connected Agents</div>
            </div>
            
            <div className="text-center space-y-2">
              <div className="text-2xl font-bold text-green-600">
                {Object.keys(ecosystemState.workflows).length}
              </div>
              <div className="text-sm text-muted-foreground">Active Workflows</div>
            </div>
            
            <div className="text-center space-y-2">
              <div className="text-2xl font-bold text-purple-600">
                {ecosystemState.communications.length}
              </div>
              <div className="text-sm text-muted-foreground">Messages Exchanged</div>
            </div>
            
            <div className="text-center space-y-2">
              <div className="text-2xl font-bold text-orange-600">
                {ecosystemState.integrations.length}
              </div>
              <div className="text-sm text-muted-foreground">Platform Integrations</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Call to Action */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5, delay: 0.8 }}
        className="text-center space-y-4 p-8 bg-gradient-to-br from-blue-50 to-purple-50 dark:from-blue-900/10 dark:to-purple-900/10 rounded-xl"
      >
        <h3 className="text-lg font-semibold">
          🚀 Building the Future of AI Agent Collaboration
        </h3>
        <p className="text-muted-foreground max-w-2xl mx-auto">
          This panel will showcase advanced {title.toLowerCase()} capabilities including real-time visualization, 
          interactive controls, and comprehensive analytics. The foundation is already working - 
          we&apos;re just adding the beautiful interface!
        </p>
        
        <Button variant="outline" className="group">
          View Technical Specifications
          <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
        </Button>
      </motion.div>

      {/* Real-time indicator */}
      {isRealTime && (
        <div className="flex items-center justify-center space-x-2 text-sm text-muted-foreground">
          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
          <span>System actively running - real data available</span>
        </div>
      )}
    </div>
  )
} 