import { useState, useEffect } from 'react'
import { Plus, Edit, Trash2, Users, UserPlus, UserMinus, Share } from 'lucide-react'
import axios from 'axios'
import toast from 'react-hot-toast'
import GroupModal from '../components/GroupModal'
import GroupMembersModal from '../components/GroupMembersModal'

interface Group {
  id: string
  name: string
  description?: string
  isActive: boolean
  createdAt: string
  updatedAt: string
  owner: {
    id: string
    username: string
    email: string
  }
  _count: {
    members: number
    sharedCredentials: number
  }
}

interface MyGroups {
  ownedGroups: Group[]
  memberGroups: Group[]
}

export default function Groups() {
  const [allGroups, setAllGroups] = useState<Group[]>([])
  const [myGroups, setMyGroups] = useState<MyGroups>({ ownedGroups: [], memberGroups: [] })
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'my' | 'all'>('my')
  const [groupModalOpen, setGroupModalOpen] = useState(false)
  const [membersModalOpen, setMembersModalOpen] = useState(false)
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)

  useEffect(() => {
    // Check user role and fetch appropriate data
    const user = JSON.parse(localStorage.getItem('user') || '{}')
    setIsAdmin(user.role === 'ADMIN')
    
    if (user.role === 'ADMIN') {
      fetchAllGroups()
    }
    fetchMyGroups()
  }, [])

  const fetchAllGroups = async () => {
    try {
      const response = await axios.get('/api/groups')
      if (response.data.success) {
        setAllGroups(response.data.groups)
      }
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to load groups')
    } finally {
      setLoading(false)
    }
  }

  const fetchMyGroups = async () => {
    try {
      const response = await axios.get('/api/groups/my')
      if (response.data.success) {
        setMyGroups({
          ownedGroups: response.data.ownedGroups,
          memberGroups: response.data.memberGroups
        })
      }
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to load your groups')
    } finally {
      setLoading(false)
    }
  }

  const handleCreateGroup = () => {
    setSelectedGroup(null)
    setGroupModalOpen(true)
  }

  const handleEditGroup = (group: Group) => {
    setSelectedGroup(group)
    setGroupModalOpen(true)
  }

  const handleDeleteGroup = async (groupId: string) => {
    if (!confirm('Are you sure you want to delete this group? This will also revoke all shared credentials for this group.')) {
      return
    }

    try {
      await axios.delete(`/api/groups/${groupId}`)
      toast.success('Group deleted successfully')
      
      if (isAdmin && activeTab === 'all') {
        fetchAllGroups()
      }
      fetchMyGroups()
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to delete group')
    }
  }

  const handleManageMembers = (group: Group) => {
    setSelectedGroup(group)
    setMembersModalOpen(true)
  }

  const handleGroupSaved = () => {
    setGroupModalOpen(false)
    if (isAdmin && activeTab === 'all') {
      fetchAllGroups()
    }
    fetchMyGroups()
  }

  const handleMembersUpdated = () => {
    setMembersModalOpen(false)
    if (isAdmin && activeTab === 'all') {
      fetchAllGroups()
    }
    fetchMyGroups()
  }

  const canEdit = (group: Group): boolean => {
    const user = JSON.parse(localStorage.getItem('user') || '{}')
    return group.owner.id === user.id || user.role === 'ADMIN'
  }

  const GroupCard = ({ group, showOwner = false }: { group: Group; showOwner?: boolean }) => (
    <div className="card p-6 hover:shadow-md transition-shadow duration-200">
      <div className="flex justify-between items-start mb-4">
        <div className="flex-1">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">{group.name}</h3>
          {group.description && (
            <p className="text-sm text-gray-600 mb-2">{group.description}</p>
          )}
          {showOwner && (
            <p className="text-xs text-gray-500">Owner: {group.owner.username}</p>
          )}
        </div>
        <div className="flex space-x-1">
          <button
            onClick={() => handleManageMembers(group)}
            className="p-2 text-gray-400 hover:text-blue-600 transition-colors duration-200"
            title="Manage members"
          >
            <Users className="h-4 w-4" />
          </button>
          {canEdit(group) && (
            <>
              <button
                onClick={() => handleEditGroup(group)}
                className="p-2 text-gray-400 hover:text-blue-600 transition-colors duration-200"
                title="Edit group"
              >
                <Edit className="h-4 w-4" />
              </button>
              <button
                onClick={() => handleDeleteGroup(group.id)}
                className="p-2 text-gray-400 hover:text-red-600 transition-colors duration-200"
                title="Delete group"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between text-sm text-gray-500">
        <div className="flex items-center space-x-4">
          <span className="flex items-center">
            <Users className="h-4 w-4 mr-1" />
            {group._count.members} members
          </span>
          <span className="flex items-center">
            <Share className="h-4 w-4 mr-1" />
            {group._count.sharedCredentials} shared credentials
          </span>
        </div>
        <div className={`px-2 py-1 rounded-full text-xs ${
          group.isActive 
            ? 'bg-green-100 text-green-800' 
            : 'bg-red-100 text-red-800'
        }`}>
          {group.isActive ? 'Active' : 'Inactive'}
        </div>
      </div>
    </div>
  )

  if (loading) {
    return (
      <div className="animate-pulse">
        <div className="h-8 bg-gray-200 rounded w-64 mb-8"></div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="card p-6">
              <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
              <div className="h-3 bg-gray-200 rounded w-1/2 mb-4"></div>
              <div className="h-8 bg-gray-200 rounded w-full"></div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Groups</h1>
          <p className="text-gray-600 mt-2">Manage user groups for credential sharing</p>
        </div>
        <button
          onClick={handleCreateGroup}
          className="btn-primary flex items-center"
        >
          <Plus className="h-4 w-4 mr-2" />
          Create Group
        </button>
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
              My Groups
            </button>
            {isAdmin && (
              <button
                onClick={() => setActiveTab('all')}
                className={`py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === 'all'
                    ? 'border-primary-500 text-primary-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                All Groups
              </button>
            )}
          </nav>
        </div>
      </div>

      {/* Content */}
      {activeTab === 'my' ? (
        <div className="space-y-8">
          {/* Owned Groups */}
          <div>
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Groups I Own</h2>
            {myGroups.ownedGroups.length === 0 ? (
              <div className="text-center py-12">
                <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500 mb-4">You don't own any groups yet</p>
                <button onClick={handleCreateGroup} className="btn-primary">
                  Create Your First Group
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {myGroups.ownedGroups.map((group) => (
                  <GroupCard key={group.id} group={group} />
                ))}
              </div>
            )}
          </div>

          {/* Member Groups */}
          <div>
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Groups I'm Member Of</h2>
            {myGroups.memberGroups.length === 0 ? (
              <div className="text-center py-8">
                <UserPlus className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                <p className="text-gray-500">You are not a member of any groups</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {myGroups.memberGroups.map((group) => (
                  <GroupCard key={group.id} group={group} showOwner={true} />
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* All Groups (Admin only) */
        <div>
          {allGroups.length === 0 ? (
            <div className="text-center py-12">
              <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500 mb-4">No groups found</p>
              <button onClick={handleCreateGroup} className="btn-primary">
                Create First Group
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {allGroups.map((group) => (
                <GroupCard key={group.id} group={group} showOwner={true} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      <GroupModal
        isOpen={groupModalOpen}
        onClose={() => setGroupModalOpen(false)}
        onSave={handleGroupSaved}
        group={selectedGroup}
      />

      <GroupMembersModal
        isOpen={membersModalOpen}
        onClose={() => setMembersModalOpen(false)}
        onSave={handleMembersUpdated}
        group={selectedGroup}
      />
    </div>
  )
}