import { useState, useEffect } from 'react'
import { Plus, Search, Eye, Edit, Trash2, Copy, Key, ExternalLink, Share, Users, User } from 'lucide-react'
import axios from 'axios'
import toast from 'react-hot-toast'
import CredentialModal from '../components/CredentialModal'
import ShareCredentialModal from '../components/ShareCredentialModal'

interface Credential {
  id: string
  title: string
  type: string
  username: string
  url?: string
  notes?: string
  tags: string[]
  lastUsed?: string
  createdAt: string
  updatedAt: string
}

interface CredentialWithPassword extends Credential {
  password: string
}

export default function Credentials() {
  const [credentials, setCredentials] = useState<Credential[]>([])
  const [sharedCredentials, setSharedCredentials] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedType, setSelectedType] = useState('')
  const [activeTab, setActiveTab] = useState<'my' | 'shared'>('my')
  const [modalOpen, setModalOpen] = useState(false)
  const [shareModalOpen, setShareModalOpen] = useState(false)
  const [selectedCredential, setSelectedCredential] = useState<Credential | null>(null)
  const [credentialTypes, setCredentialTypes] = useState<Array<{ value: string; label: string }>>([])

  const fetchCredentials = async () => {
    try {
      const response = await axios.get('/credentials')
      if (response.data.success) {
        setCredentials(response.data.credentials)
      }
    } catch (error) {
      toast.error('Failed to load credentials')
    } finally {
      setLoading(false)
    }
  }

  const fetchCredentialTypes = async () => {
    try {
      const response = await axios.get('/credentials/types/list')
      if (response.data.success) {
        setCredentialTypes(response.data.types)
      }
    } catch (error) {
      console.error('Failed to load credential types')
    }
  }

  const fetchSharedCredentials = async () => {
    try {
      const response = await axios.get('/sharing/received')
      if (response.data.success) {
        const allShared = [
          ...response.data.userShares.map((share: any) => ({
            ...share,
            sourceType: 'user',
            sourceName: `Shared by ${share.credential.user.username}`
          })),
          ...response.data.groupShares.map((share: any) => ({
            ...share,
            sourceType: 'group', 
            sourceName: `Shared via ${share.group.name}`
          }))
        ]
        setSharedCredentials(allShared)
      }
    } catch (error) {
      console.error('Failed to load shared credentials')
    }
  }

  useEffect(() => {
    fetchCredentials()
    fetchCredentialTypes()
    fetchSharedCredentials()
  }, [])

  const filteredCredentials = credentials.filter(credential => {
    const matchesSearch = 
      credential.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      credential.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
      credential.tags.some(tag => tag.toLowerCase().includes(searchTerm.toLowerCase()))
    
    const matchesType = !selectedType || credential.type === selectedType

    return matchesSearch && matchesType
  })

  const handleCreateCredential = () => {
    setSelectedCredential(null)
    setModalOpen(true)
  }

  const handleEditCredential = (credential: Credential) => {
    setSelectedCredential(credential)
    setModalOpen(true)
  }

  const handleShareCredential = (credential: Credential) => {
    setSelectedCredential(credential)
    setShareModalOpen(true)
  }

  const handleViewPassword = async (credentialId: string, isShared = false) => {
    try {
      const endpoint = isShared 
        ? `/sharing/credentials/${credentialId}/access`
        : `/credentials/${credentialId}`
      
      const response = await axios.get(endpoint)
      if (response.data.success) {
        const credential: CredentialWithPassword = response.data.credential
        navigator.clipboard.writeText(credential.password)
        toast.success('Password copied to clipboard')
      }
    } catch (error) {
      toast.error('Failed to retrieve password')
    }
  }

  const handleCopyUsername = (username: string) => {
    navigator.clipboard.writeText(username)
    toast.success('Username copied to clipboard')
  }

  const handleDeleteCredential = async (credentialId: string) => {
    if (!confirm('Are you sure you want to delete this credential? This action cannot be undone.')) {
      return
    }

    try {
      await axios.delete(`/credentials/${credentialId}`)
      toast.success('Credential deleted successfully')
      fetchCredentials()
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to delete credential')
    }
  }

  const handleCredentialSaved = () => {
    setModalOpen(false)
    fetchCredentials()
  }

  const handleShareSaved = () => {
    setShareModalOpen(false)
    fetchCredentials() // Refresh in case sharing affects main list
    fetchSharedCredentials()
  }

  const getTypeLabel = (type: string) => {
    const typeObj = credentialTypes.find(t => t.value === type)
    return typeObj?.label || type
  }

  const getTypeColor = (type: string) => {
    const colors = {
      'VCENTER': 'bg-blue-100 text-blue-800',
      'ACTIVE_DIRECTORY': 'bg-purple-100 text-purple-800',
      'DATABASE_MYSQL': 'bg-orange-100 text-orange-800',
      'DATABASE_POSTGRES': 'bg-green-100 text-green-800',
      'DATABASE_MSSQL': 'bg-red-100 text-red-800',
      'WINDOWS_SERVER': 'bg-indigo-100 text-indigo-800',
      'LINUX_SERVER': 'bg-yellow-100 text-yellow-800',
      'NETWORK_DEVICE': 'bg-cyan-100 text-cyan-800',
      'WEB_APPLICATION': 'bg-pink-100 text-pink-800',
      'EMAIL_SERVER': 'bg-gray-100 text-gray-800',
      'BACKUP_SYSTEM': 'bg-emerald-100 text-emerald-800',
      'MONITORING_TOOL': 'bg-violet-100 text-violet-800',
      'CUSTOM': 'bg-slate-100 text-slate-800'
    }
    return colors[type as keyof typeof colors] || 'bg-gray-100 text-gray-800'
  }

  if (loading) {
    return (
      <div className="animate-pulse">
        <div className="h-8 bg-gray-200 rounded w-64 mb-8"></div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="card p-6">
              <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
              <div className="h-4 bg-gray-200 rounded w-1/2 mb-4"></div>
              <div className="h-8 bg-gray-200 rounded w-full"></div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div>
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Credentials</h1>
          <p className="text-gray-600 mt-2">Manage your secure passwords and account information</p>
        </div>
        <button
          onClick={handleCreateCredential}
          className="btn-primary flex items-center"
        >
          <Plus className="h-4 w-4 mr-2" />
          Add Credential
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
          <input
            type="text"
            placeholder="Search credentials..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="input-field pl-10"
          />
        </div>
        <select
          value={selectedType}
          onChange={(e) => setSelectedType(e.target.value)}
          className="input-field sm:w-64"
        >
          <option value="">All Types</option>
          {credentialTypes.map(type => (
            <option key={type.value} value={type.value}>
              {type.label}
            </option>
          ))}
        </select>
      </div>

      {/* Tabs */}
      <div className="mb-6">
        <div className="border-b border-gray-200">
          <nav className="-mb-px flex space-x-8">
            <button
              onClick={() => setActiveTab('my')}
              className={`py-2 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'my'
                  ? 'border-primary-500 text-primary-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              My Credentials ({credentials.length})
            </button>
            <button
              onClick={() => setActiveTab('shared')}
              className={`py-2 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'shared'
                  ? 'border-primary-500 text-primary-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Shared with Me ({sharedCredentials.length})
            </button>
          </nav>
        </div>
      </div>

      {/* Credentials Content */}
      {filteredCredentials.length === 0 ? (
        <div className="text-center py-12">
          <Key className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-500 mb-4">
            {searchTerm || selectedType ? 'No credentials match your filters' : 'No credentials found'}
          </p>
          {!searchTerm && !selectedType && (
            <button
              onClick={handleCreateCredential}
              className="btn-primary"
            >
              Add Your First Credential
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCredentials.map((credential) => (
            <div key={credential.id} className="card p-6 hover:shadow-md transition-shadow duration-200">
              <div className="flex justify-between items-start mb-4">
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">{credential.title}</h3>
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getTypeColor(credential.type)}`}>
                    {getTypeLabel(credential.type)}
                  </span>
                </div>
                <div className="flex space-x-1">
                  <button
                    onClick={() => handleEditCredential(credential)}
                    className="p-1.5 text-gray-400 hover:text-blue-600 transition-colors duration-200"
                    title="Edit"
                  >
                    <Edit className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => handleDeleteCredential(credential.id)}
                    className="p-1.5 text-gray-400 hover:text-red-600 transition-colors duration-200"
                    title="Delete"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-500">Username:</span>
                  <div className="flex items-center space-x-1">
                    <span className="text-sm text-gray-900 font-medium">{credential.username}</span>
                    <button
                      onClick={() => handleCopyUsername(credential.username)}
                      className="p-1 text-gray-400 hover:text-blue-600 transition-colors duration-200"
                      title="Copy username"
                    >
                      <Copy className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-500">Password:</span>
                  <button
                    onClick={() => handleViewPassword(credential.id)}
                    className="flex items-center space-x-1 text-sm text-primary-600 hover:text-primary-800 transition-colors duration-200"
                    title="Copy password"
                  >
                    <Eye className="h-3 w-3" />
                    <span>Copy</span>
                  </button>
                </div>

                {credential.url && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-500">URL:</span>
                    <a
                      href={credential.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center space-x-1 text-sm text-primary-600 hover:text-primary-800 transition-colors duration-200"
                      title="Open URL"
                    >
                      <ExternalLink className="h-3 w-3" />
                      <span>Open</span>
                    </a>
                  </div>
                )}

                {credential.tags.length > 0 && (
                  <div className="pt-2">
                    <div className="flex flex-wrap gap-1">
                      {credential.tags.map((tag, index) => (
                        <span
                          key={index}
                          className="inline-flex items-center px-2 py-0.5 rounded text-xs bg-gray-100 text-gray-800"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {credential.lastUsed && (
                  <div className="pt-2 border-t border-gray-100">
                    <span className="text-xs text-gray-500">
                      Last used: {new Date(credential.lastUsed).toLocaleDateString()}
                    </span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <CredentialModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleCredentialSaved}
        credential={selectedCredential}
        credentialTypes={credentialTypes}
      />
    </div>
  )
}