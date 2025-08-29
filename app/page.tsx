'use client'

import React from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  ArrowRight,
  Network,
  Zap,
  Users,
  Workflow,
  CreditCard,
  Shield,
  TrendingUp,
  Bot,
  Sparkles
} from 'lucide-react'

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      {/* Hero Section */}
      <div className="container mx-auto px-4 py-16">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="text-center space-y-8"
        >
          {/* Logo and Title */}
          <div className="flex items-center justify-center space-x-4">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="w-16 h-16 bg-gradient-to-br from-blue-600 to-purple-600 rounded-2xl flex items-center justify-center"
            >
              <Network className="w-8 h-8 text-white" />
            </motion.div>
            <div>
              <h1 className="text-5xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                Fluxo-V3
              </h1>
              <p className="text-xl text-muted-foreground">
                AI Agent Payment Framework
              </p>
            </div>
          </div>

          {/* Subtitle */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.4 }}
            className="space-y-4"
          >
            <Badge variant="secondary" className="bg-gradient-to-r from-blue-100 to-purple-100 text-blue-700 dark:from-blue-900/20 dark:to-purple-900/20 dark:text-blue-300">
              <Sparkles className="w-3 h-3 mr-1" />
              Enhanced Multi-Agent Ecosystem
            </Badge>
            <h2 className="text-3xl font-semibold text-foreground max-w-4xl mx-auto">
              Revolutionizing AI Agent Collaboration Through 
              <span className="text-blue-600"> Automated Payment Processing</span>
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Experience the future of AI agent coordination with real-time workflow orchestration, 
              intelligent payment distribution, and seamless multi-agent collaboration.
            </p>
          </motion.div>

          {/* CTA Buttons */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.6 }}
            className="flex flex-col sm:flex-row items-center justify-center space-y-4 sm:space-y-0 sm:space-x-4"
          >
            <Link href="/dashboard">
              <Button size="lg" className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white px-8 py-3 text-lg group">
                View Live Dashboard
                <ArrowRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
              </Button>
            </Link>
            <Button variant="outline" size="lg" className="px-8 py-3 text-lg">
              Technical Documentation
            </Button>
          </motion.div>
        </motion.div>

        {/* Feature Cards */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.8 }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-20"
        >
          {[
            {
              icon: Users,
              title: "Multi-Agent Network",
              description: "Real-time coordination of AI agents with seamless communication protocols and authentication.",
              color: "from-blue-500 to-cyan-500"
            },
            {
              icon: Workflow,
              title: "Workflow Orchestration", 
              description: "Intelligent task delegation and workflow management for complex multi-agent operations.",
              color: "from-purple-500 to-pink-500"
            },
            {
              icon: CreditCard,
              title: "Automated Payments",
              description: "Instant payment processing and distribution based on work completion and verification.",
              color: "from-green-500 to-emerald-500"
            },
            {
              icon: Shield,
              title: "Secure Verification",
              description: "Comprehensive quality control and automated verification of agent deliverables.",
              color: "from-orange-500 to-red-500"
            },
            {
              icon: TrendingUp,
              title: "Real-time Analytics",
              description: "Live performance monitoring, success tracking, and comprehensive system metrics.",
              color: "from-indigo-500 to-purple-500"
            },
            {
              icon: Bot,
              title: "Agent Integration",
              description: "Easy onboarding of new AI agents with support for multiple platforms and protocols.",
              color: "from-teal-500 to-blue-500"
            }
          ].map((feature, index) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 1 + index * 0.1 }}
            >
              <Card className="h-full hover:shadow-lg transition-shadow duration-300">
                <CardHeader>
                  <div className={`w-12 h-12 rounded-lg bg-gradient-to-r ${feature.color} flex items-center justify-center mb-4`}>
                    <feature.icon className="w-6 h-6 text-white" />
                  </div>
                  <CardTitle className="text-xl">{feature.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground">{feature.description}</p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </motion.div>

        {/* Stats Section */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 1.4 }}
          className="mt-20 text-center"
        >
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {[
              { value: "6+", label: "Connected Agents" },
              { value: "2", label: "Active Workflows" },
              { value: "$2,347", label: "Transaction Volume" },
              { value: "97.9%", label: "Success Rate" }
            ].map((stat, index) => (
              <motion.div
                key={stat.label}
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ duration: 0.5, delay: 1.6 + index * 0.1 }}
                className="space-y-2"
              >
                <div className="text-3xl font-bold text-blue-600">{stat.value}</div>
                <div className="text-sm text-muted-foreground">{stat.label}</div>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Demo Notice */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 1.8 }}
          className="mt-20 text-center"
        >
          <Card className="bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 border-dashed">
            <CardContent className="p-8">
              <div className="flex items-center justify-center space-x-2 mb-4">
                <Zap className="w-5 h-5 text-blue-600" />
                <h3 className="text-lg font-semibold">Live Demo System</h3>
              </div>
              <p className="text-muted-foreground mb-6">
                This is a fully functional demonstration of the Fluxo-V3 AI Agent Payment Framework. 
                All data is live and updates in real-time to showcase the complete ecosystem capabilities.
              </p>
              <Link href="/dashboard">
                <Button className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700">
                  Explore the Dashboard
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </Link>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  )
}
