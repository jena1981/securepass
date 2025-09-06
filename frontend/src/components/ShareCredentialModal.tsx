import { useState, useEffect } from 'react'
import { Dialog } from '@headlessui/react'
import { X, Users, User, Share } from 'lucide-react'
import axios from 'axios'
import toast from 'react-hot-toast'

interface Credential {
  id: string
  title: string
}

interface Group {
  id: string
  name: string
  description?: string
  _count: {
    members: number
  }
}

interface User {
  id: string
  username: string
  email: string
}

interface Share {
  id: string
  permission: string
  shareType: string
  createdAt: string
  user?: {
    id: string
    username: string
    email: string
  }
  group?: {
    id: string
    name: string
    description?: string
  }
}

interface ShareCredentialModalProps {
  isOpen: boolean
  onClose: () => void
  onSave: () => void
  credential?: Credential | null
}

export default function ShareCredentialModal({ isOpen, onClose, onSave, credential }: ShareCredentialModalProps) {
  const [shareType, setShareType] = useState<'USER' | 'GROUP'>('USER')
  const [selectedTargetId, setSelectedTargetId] = useState('')
  const [permission, setPermission] = useState<'VIEWER' | 'EDITOR'>('VIEWER')
  const [users, setUsers] = useState<User[]>([])
  const [groups, setGroups] = useState<Group[]>([])
  const [existingShares, setExistingShares] = useState<Share[]>([])
  const [loading, setLoading] = useState(false)
  const [activeTab, setActiveTab] = useState<'share' | 'existing'>('share')

  useEffect(() => {
    if (isOpen && credential) {
      fetchAvailableTargets()
      fetchExistingShares()
    }
  }, [isOpen, credential])

  const fetchAvailableTargets = async () => {
    try {
      // Fetch groups
      const groupsResponse = await axios.get('/api/groups/my')
      if (groupsResponse.data.success) {
        // Include both owned and member groups for sharing
        const allGroups = [
          ...groupsResponse.data.ownedGroups,
          ...groupsResponse.data.memberGroups
        ]
        setGroups(allGroups)
      }

      // Try to fetch users (admin only)
      try {
        const usersResponse = await axios.get('/api/users')
        if (usersResponse.data.success) {
          // Exclude current user
          const currentUser = JSON.parse(localStorage.getItem('user') || '{}')
          setUsers(usersResponse.data.users.filter((user: User) => user.id !== currentUser.id))
        }
      } catch (error) {
        // Not an admin, can't see all users
        setUsers([])
      }
    } catch (error) {
      console.error('Failed to fetch targets:', error)
    }
  }

  const fetchExistingShares = async () => {
    if (!credential) return

    try {
      const response = await axios.get(`/api/sharing/credentials/${credential.id}/shares`)
      if (response.data.success) {
        setExistingShares(response.data.shares)
      }
    } catch (error) {
      console.error('Failed to fetch existing shares:', error)
    }
  }

  const handleShare = async () => {
    if (!credential || !selectedTargetId) return

    setLoading(true)

    try {
      await axios.post(`/api/sharing/credentials/${credential.id}/share`, {
        shareType,
        targetId: selectedTargetId,
        permission
      })

      toast.success(`Credential shared with ${shareType.toLowerCase()} successfully`)
      setSelectedTargetId('')
      fetchExistingShares() // Refresh existing shares
      onSave()
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to share credential')
    } finally {
      setLoading(false)
    }
  }

  const handleRevokeShare = async (shareId: string, targetName: string) => {
    if (!confirm(`Are you sure you want to revoke access for ${targetName}?`)) {
      return
    }

    try {
      await axios.delete(`/api/sharing/shares/${shareId}`)
      toast.success('Share revoked successfully')
      fetchExistingShares() // Refresh existing shares
      onSave()
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to revoke share')
    }
  }

  const handleUpdatePermission = async (shareId: string, newPermission: string) => {
    try {
      await axios.put(`/api/sharing/shares/${shareId}`, {
        permission: newPermission
      })
      toast.success('Permission updated successfully')
      fetchExistingShares() // Refresh existing shares
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to update permission')
    }
  }

  const getAvailableTargets = () => {
    if (shareType === 'USER') {
      return users.filter(user => 
        !existingShares.some(share => 
          share.shareType === 'USER' && share.user?.id === user.id
        )
      )
    } else {
      return groups.filter(group => 
        !existingShares.some(share => 
          share.shareType === 'GROUP' && share.group?.id === group.id
        )
      )
    }
  }

  if (!credential) return null

  return (
    <Dialog open={isOpen} onClose={onClose} className="relative z-50">
      <div className="fixed inset-0 bg-black/30" aria-hidden="true" />
      
      <div className="fixed inset-0 flex items-center justify-center p-4">
        <Dialog.Panel className="mx-auto max-w-2xl w-full bg-white rounded-lg shadow-lg max-h-[90vh] overflow-y-auto">
          <div className="flex justify-between items-center p-6 border-b">
            <div>
              <Dialog.Title className="text-lg font-semibold text-gray-900">
                Share Credential
              </Dialog.Title>
              <p className="text-sm text-gray-600 mt-1">Credential: {credential.title}</p>
            </div>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Tabs */}
          <div className="border-b border-gray-200">
            <nav className="-mb-px flex px-6">
              <button
                onClick={() => setActiveTab('share')}
                className={`py-3 px-4 border-b-2 font-medium text-sm ${
                  activeTab === 'share'
                    ? 'border-primary-500 text-primary-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                Share Credential
              </button>
              <button
                onClick={() => setActiveTab('existing')}
                className={`py-3 px-4 border-b-2 font-medium text-sm ${
                  activeTab === 'existing'
                    ? 'border-primary-500 text-primary-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                Existing Shares ({existingShares.length})
              </button>
            </nav>
          </div>

          <div className="p-6">
            {activeTab === 'share' ? (
              <div className="space-y-6">
                {/* Share Type */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-3">
                    Share With
                  </label>
                  <div className="flex space-x-4">
                    <button
                      onClick={() => setShareType('USER')}
                      className={`flex-1 p-4 border-2 rounded-lg text-center transition-all ${
                        shareType === 'USER'
                          ? 'border-primary-500 bg-primary-50 text-primary-700'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                      disabled={users.length === 0}
                    >
                      <User className="h-6 w-6 mx-auto mb-2" />
                      <div className="font-medium">Individual User</div>
                      <div className="text-xs text-gray-500 mt-1">
                        {users.length === 0 ? 'No users available' : `${users.length} users available`}
                      </div>
                    </button>
                    <button
                      onClick={() => setShareType('GROUP')}
                      className={`flex-1 p-4 border-2 rounded-lg text-center transition-all ${
                        shareType === 'GROUP'
                          ? 'border-primary-500 bg-primary-50 text-primary-700'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                      disabled={groups.length === 0}
                    >
                      <Users className="h-6 w-6 mx-auto mb-2" />
                      <div className="font-medium">Group</div>
                      <div className="text-xs text-gray-500 mt-1">
                        {groups.length === 0 ? 'No groups available' : `${groups.length} groups available`}
                      </div>
                    </button>
                  </div>
                </div>

                {/* Target Selection */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    {shareType === 'USER' ? 'Select User' : 'Select Group'}
                  </label>
                  <select
                    value={selectedTargetId}
                    onChange={(e) => setSelectedTargetId(e.target.value)}
                    className="input-field"
                    disabled={getAvailableTargets().length === 0}
                  >
                    <option value="">
                      {getAvailableTargets().length === 0 
                        ? `No available ${shareType.toLowerCase()}s to share with`
                        : `Choose a ${shareType.toLowerCase()}...`
                      }
                    </option>
                    {getAvailableTargets().map((target: any) => (
                      <option key={target.id} value={target.id}>
                        {shareType === 'USER' 
                          ? `${target.username} (${target.email})`
                          : `${target.name} (${target._count?.members || 0} members)`
                        }
                      </option>
                    ))}
                  </select>
                </div>

                {/* Permission Level */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-3">
                    Permission Level
                  </label>
                  <div className="space-y-2">
                    <label className="flex items-center">
                      <input
                        type="radio"
                        name="permission"
                        value="VIEWER"
                        checked={permission === 'VIEWER'}
                        onChange={(e) => setPermission(e.target.value as 'VIEWER' | 'EDITOR')}
                        className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300"
                      />
                      <div className="ml-3">
                        <div className="text-sm font-medium text-gray-700">Viewer</div>
                        <div className="text-xs text-gray-500">Can view and copy credential</div>
                      </div>
                    </label>
                    <label className="flex items-center">
                      <input
                        type="radio"
                        name="permission"
                        value="EDITOR"
                        checked={permission === 'EDITOR'}
                        onChange={(e) => setPermission(e.target.value as 'VIEWER' | 'EDITOR')}
                        className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300"
                      />
                      <div className="ml-3">
                        <div className="text-sm font-medium text-gray-700">Editor</div>
                        <div className="text-xs text-gray-500">Can view, copy, and modify credential</div>
                      </div>
                    </label>
                  </div>
                </div>

                {/* Share Button */}
                <div className="flex justify-end space-x-3">
                  <button
                    onClick={onClose}
                    className="btn-secondary"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleShare}
                    disabled={!selectedTargetId || loading}
                    className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
                  >
                    {loading ? (
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    ) : (
                      <Share className="h-4 w-4 mr-2" />
                    )}
                    Share Credential
                  </button>
                </div>
              </div>
            ) : (
              /* Existing Shares Tab */
              <div>
                {existingShares.length === 0 ? (
                  <div className="text-center py-8">
                    <Share className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                    <p className="text-gray-500">This credential is not shared with anyone</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {existingShares.map((share) => (
                      <div key={share.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                        <div className="flex items-center">
                          <div className="h-10 w-10 rounded-full bg-primary-100 flex items-center justify-center">
                            {share.shareType === 'USER' ? (
                              <User className="h-5 w-5 text-primary-600" />
                            ) : (
                              <Users className="h-5 w-5 text-primary-600" />
                            )}
                          </div>
                          <div className="ml-3">
                            <div className="font-medium text-gray-900">
                              {share.shareType === 'USER' 
                                ? share.user?.username 
                                : share.group?.name
                              }
                            </div>
                            <div className="text-sm text-gray-500">
                              {share.shareType === 'USER' 
                                ? share.user?.email
                                : share.group?.description || 'Group'
                              }
                            </div>
                            <div className="text-xs text-gray-400">
                              Shared: {new Date(share.createdAt).toLocaleDateString()}
                            </div>
                          </div>
                        </div>
                        
                        <div className="flex items-center space-x-2">
                          <select
                            value={share.permission}
                            onChange={(e) => handleUpdatePermission(share.id, e.target.value)}
                            className="text-sm border border-gray-300 rounded px-2 py-1"
                          >
                            <option value="VIEWER">Viewer</option>
                            <option value="EDITOR">Editor</option>
                          </select>
                          <button
                            onClick={() => handleRevokeShare(
                              share.id, 
                              share.shareType === 'USER' 
                                ? share.user?.username || 'User'
                                : share.group?.name || 'Group'
                            )}
                            className="text-red-600 hover:text-red-800 text-sm"
                          >
                            Revoke
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </Dialog.Panel>
      </div>
    </Dialog>
  )
}