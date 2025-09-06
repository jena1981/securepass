import { useState, useEffect } from 'react'
import { Dialog } from '@headlessui/react'
import { X, Plus, Trash2, User, Crown } from 'lucide-react'
import axios from 'axios'
import toast from 'react-hot-toast'

interface Group {
  id: string
  name: string
  owner: {
    id: string
    username: string
    email: string
  }
}

interface Member {
  id: string
  joinedAt: string
  isActive: boolean
  user: {
    id: string
    username: string
    email: string
    role: string
    lastLoginAt?: string
  }
}

interface AvailableUser {
  id: string
  username: string
  email: string
  role: string
}

interface GroupMembersModalProps {
  isOpen: boolean
  onClose: () => void
  onSave: () => void
  group?: Group | null
}

export default function GroupMembersModal({ isOpen, onClose, onSave, group }: GroupMembersModalProps) {
  const [members, setMembers] = useState<Member[]>([])
  const [availableUsers, setAvailableUsers] = useState<AvailableUser[]>([])
  const [loading, setLoading] = useState(false)
  const [selectedUserId, setSelectedUserId] = useState('')
  const [currentUserId, setCurrentUserId] = useState('')

  useEffect(() => {
    const user = JSON.parse(localStorage.getItem('user') || '{}')
    setCurrentUserId(user.id)
  }, [])

  useEffect(() => {
    if (isOpen && group) {
      fetchMembers()
      fetchAvailableUsers()
    }
  }, [isOpen, group])

  const fetchMembers = async () => {
    if (!group) return

    try {
      setLoading(true)
      const response = await axios.get(`/api/groups/${group.id}/members`)
      if (response.data.success) {
        setMembers(response.data.members)
      }
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to load members')
    } finally {
      setLoading(false)
    }
  }

  const fetchAvailableUsers = async () => {
    try {
      const response = await axios.get('/api/users')
      if (response.data.success) {
        setAvailableUsers(response.data.users.filter((user: AvailableUser) => 
          user.id !== group?.owner.id // Exclude group owner
        ))
      }
    } catch (error: any) {
      // Only admins can see all users, so we'll handle this gracefully
      console.warn('Could not fetch all users (admin only feature)')
      setAvailableUsers([])
    }
  }

  const canManageMembers = (): boolean => {
    const user = JSON.parse(localStorage.getItem('user') || '{}')
    return group?.owner.id === user.id || user.role === 'ADMIN'
  }

  const handleAddMember = async () => {
    if (!selectedUserId || !group) return

    try {
      await axios.post(`/api/groups/${group.id}/members`, {
        userId: selectedUserId
      })
      
      toast.success('Member added successfully')
      setSelectedUserId('')
      fetchMembers()
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to add member')
    }
  }

  const handleRemoveMember = async (userId: string, username: string) => {
    if (!confirm(`Are you sure you want to remove ${username} from this group?`)) {
      return
    }

    try {
      await axios.delete(`/api/groups/${group?.id}/members/${userId}`)
      toast.success('Member removed successfully')
      fetchMembers()
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to remove member')
    }
  }

  const getMembersNotInGroup = () => {
    const memberUserIds = members.map(member => member.user.id)
    return availableUsers.filter(user => !memberUserIds.includes(user.id))
  }

  const handleClose = () => {
    onClose()
    onSave() // Trigger refresh of parent component
  }

  if (!group) return null

  return (
    <Dialog open={isOpen} onClose={handleClose} className="relative z-50">
      <div className="fixed inset-0 bg-black/30" aria-hidden="true" />
      
      <div className="fixed inset-0 flex items-center justify-center p-4">
        <Dialog.Panel className="mx-auto max-w-2xl w-full bg-white rounded-lg shadow-lg max-h-[90vh] overflow-y-auto">
          <div className="flex justify-between items-center p-6 border-b">
            <div>
              <Dialog.Title className="text-lg font-semibold text-gray-900">
                Manage Group Members
              </Dialog.Title>
              <p className="text-sm text-gray-600 mt-1">Group: {group.name}</p>
            </div>
            <button
              onClick={handleClose}
              className="text-gray-400 hover:text-gray-600"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="p-6">
            {/* Group Owner */}
            <div className="mb-6">
              <h3 className="text-sm font-medium text-gray-900 mb-3 flex items-center">
                <Crown className="h-4 w-4 mr-2 text-yellow-500" />
                Group Owner
              </h3>
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                <div className="flex items-center">
                  <div className="h-8 w-8 rounded-full bg-yellow-100 flex items-center justify-center">
                    <User className="h-4 w-4 text-yellow-600" />
                  </div>
                  <div className="ml-3">
                    <div className="font-medium text-gray-900">{group.owner.username}</div>
                    <div className="text-sm text-gray-500">{group.owner.email}</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Add Member Section */}
            {canManageMembers() && getMembersNotInGroup().length > 0 && (
              <div className="mb-6">
                <h3 className="text-sm font-medium text-gray-900 mb-3">Add Member</h3>
                <div className="flex space-x-3">
                  <select
                    value={selectedUserId}
                    onChange={(e) => setSelectedUserId(e.target.value)}
                    className="input-field flex-1"
                  >
                    <option value="">Select a user to add...</option>
                    {getMembersNotInGroup().map((user) => (
                      <option key={user.id} value={user.id}>
                        {user.username} ({user.email})
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={handleAddMember}
                    disabled={!selectedUserId}
                    className="btn-primary flex items-center disabled:opacity-50"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add
                  </button>
                </div>
              </div>
            )}

            {/* Members List */}
            <div>
              <h3 className="text-sm font-medium text-gray-900 mb-3">
                Members ({members.length})
              </h3>
              
              {loading ? (
                <div className="animate-pulse space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center space-x-3">
                      <div className="h-10 w-10 bg-gray-200 rounded-full"></div>
                      <div className="flex-1">
                        <div className="h-4 bg-gray-200 rounded w-1/4 mb-1"></div>
                        <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : members.length === 0 ? (
                <div className="text-center py-8">
                  <User className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                  <p className="text-gray-500">No members in this group</p>
                  {canManageMembers() && (
                    <p className="text-sm text-gray-400 mt-1">
                      Add members using the form above
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {members.map((member) => (
                    <div key={member.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center">
                        <div className="h-10 w-10 rounded-full bg-primary-100 flex items-center justify-center">
                          <User className="h-5 w-5 text-primary-600" />
                        </div>
                        <div className="ml-3">
                          <div className="font-medium text-gray-900 flex items-center">
                            {member.user.username}
                            {member.user.role === 'ADMIN' && (
                              <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-purple-100 text-purple-800">
                                Admin
                              </span>
                            )}
                          </div>
                          <div className="text-sm text-gray-500">{member.user.email}</div>
                          <div className="text-xs text-gray-400">
                            Joined: {new Date(member.joinedAt).toLocaleDateString()}
                            {member.user.lastLoginAt && (
                              <span className="ml-2">
                                Last login: {new Date(member.user.lastLoginAt).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      
                      {canManageMembers() && (
                        <button
                          onClick={() => handleRemoveMember(member.user.id, member.user.username)}
                          className="p-2 text-gray-400 hover:text-red-600 transition-colors duration-200"
                          title="Remove from group"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex justify-end pt-6 border-t border-gray-200 mt-6">
              <button
                onClick={handleClose}
                className="btn-primary"
              >
                Done
              </button>
            </div>
          </div>
        </Dialog.Panel>
      </div>
    </Dialog>
  )
}