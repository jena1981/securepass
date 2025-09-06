import { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { Key, Users, Shield, Clock } from 'lucide-react'
import axios from 'axios'

interface DashboardStats {
  totalCredentials: number
  totalUsers?: number
  lastLogin: string
  recentActivity: Array<{
    id: string
    action: string
    resource: string
    createdAt: string
  }>
}

export default function Dashboard() {
  const { user } = useAuth()
  const [stats, setStats] = useState<DashboardStats>({
    totalCredentials: 0,
    lastLogin: new Date().toISOString(),
    recentActivity: []
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const [credentialsRes, usersRes] = await Promise.all([
          axios.get('/credentials'),
          user?.role === 'ADMIN' ? axios.get('/users') : Promise.resolve(null)
        ])

        setStats({
          totalCredentials: credentialsRes.data.credentials?.length || 0,
          totalUsers: usersRes?.data.users?.length,
          lastLogin: user?.lastLoginAt || new Date().toISOString(),
          recentActivity: []
        })
      } catch (error) {
        console.error('Failed to fetch dashboard data:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchDashboardData()
  }, [user])

  const statCards = [
    {
      name: 'My Credentials',
      value: stats.totalCredentials,
      icon: Key,
      color: 'bg-blue-500'
    },
    ...(user?.role === 'ADMIN' && stats.totalUsers !== undefined ? [{
      name: 'Total Users',
      value: stats.totalUsers,
      icon: Users,
      color: 'bg-green-500'
    }] : []),
    {
      name: 'Security Level',
      value: 'High',
      icon: Shield,
      color: 'bg-purple-500'
    },
    {
      name: 'Last Login',
      value: new Date(stats.lastLogin).toLocaleDateString(),
      icon: Clock,
      color: 'bg-orange-500'
    }
  ]

  if (loading) {
    return (
      <div className="animate-pulse">
        <div className="h-8 bg-gray-200 rounded w-64 mb-8"></div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="card p-6">
              <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
              <div className="h-8 bg-gray-200 rounded w-1/2"></div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-600 mt-2">Welcome back, {user?.username}!</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {statCards.map((stat) => (
          <div key={stat.name} className="card p-6">
            <div className="flex items-center">
              <div className={`p-2 rounded-lg ${stat.color}`}>
                <stat.icon className="h-6 w-6 text-white" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">{stat.name}</p>
                <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h3>
          <div className="space-y-3">
            <a
              href="/credentials"
              className="block p-3 rounded-lg bg-primary-50 hover:bg-primary-100 transition-colors duration-200"
            >
              <div className="flex items-center">
                <Key className="h-5 w-5 text-primary-600 mr-3" />
                <span className="text-primary-800 font-medium">Add New Credential</span>
              </div>
            </a>
            {user?.role === 'ADMIN' && (
              <a
                href="/users"
                className="block p-3 rounded-lg bg-green-50 hover:bg-green-100 transition-colors duration-200"
              >
                <div className="flex items-center">
                  <Users className="h-5 w-5 text-green-600 mr-3" />
                  <span className="text-green-800 font-medium">Manage Users</span>
                </div>
              </a>
            )}
          </div>
        </div>

        <div className="card p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Security Tips</h3>
          <div className="space-y-3 text-sm text-gray-600">
            <div className="flex items-start">
              <Shield className="h-4 w-4 text-green-600 mr-2 mt-0.5 flex-shrink-0" />
              <span>Use strong, unique passwords for each account</span>
            </div>
            <div className="flex items-start">
              <Shield className="h-4 w-4 text-blue-600 mr-2 mt-0.5 flex-shrink-0" />
              <span>Regularly update your stored credentials</span>
            </div>
            <div className="flex items-start">
              <Shield className="h-4 w-4 text-purple-600 mr-2 mt-0.5 flex-shrink-0" />
              <span>Change your master password periodically</span>
            </div>
            <div className="flex items-start">
              <Shield className="h-4 w-4 text-orange-600 mr-2 mt-0.5 flex-shrink-0" />
              <span>Never share your password manager access</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}