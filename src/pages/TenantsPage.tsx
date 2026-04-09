import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getTenants, getTenant, createTenant, getTenantUsers, addTenantUser, updateUserRole, deleteUser } from '../api'
import type { CreateTenantRequest, AddUserRequest } from '../types'
import { useAuth } from '../contexts/AuthContext'
import {
  Button, Card, CardHeader, CardBody, Input, Select, Modal,
  Table, Thead, Tbody, Th, Tr, Td, Spinner, Empty,
  Toast, ToastProvider, ToastViewport
} from '../components/ui'
import { formatDate } from '../utils'

const ROLES = [
  { value: 'tenant-admin',   label: 'Tenant Admin'   },
  { value: 'tenant-user',    label: 'Tenant User'    },
  { value: 'device-manager', label: 'Device Manager' },
]

const emptyUser: AddUserRequest = {
  username: '', email: '', firstName: '', lastName: '', password: '', role: 'tenant-user',
}

export default function TenantsPage() {
  const { user, isSuperAdmin } = useAuth()
  const qc = useQueryClient()

  const [selectedTenantId, setSelectedTenantId] = useState<string>(user?.tenant_id ?? '')
  const [showCreateTenant, setShowCreateTenant] = useState(false)
  const [showAddUser, setShowAddUser]           = useState(false)
  const [tenantForm, setTenantForm]             = useState<CreateTenantRequest>({ slug: '', displayName: '', dbHost: 'postgres', dbPort: 5432 })
  const [userForm, setUserForm]                 = useState<AddUserRequest>(emptyUser)
  const [editUser, setEditUser]                 = useState<{ id: string; username: string } | null>(null)
  const [editRole, setEditRole]                 = useState('tenant-user')
  const [toast, setToast]                       = useState<{ msg: string; type: 'success' | 'error' } | null>(null)

  // Superadmin: all tenants for the switcher
  const { data: allTenants = [] } = useQuery({
    queryKey: ['tenants'],
    queryFn:  getTenants,
    enabled:  isSuperAdmin,
  })

  // Auto-select first tenant for superadmin once list loads
  useEffect(() => {
    if (isSuperAdmin && allTenants.length > 0 && !selectedTenantId) {
      setSelectedTenantId(allTenants[0].id)
    }
  }, [allTenants, isSuperAdmin, selectedTenantId])

  const tenantId = selectedTenantId

  const { data: tenant } = useQuery({
    queryKey: ['tenant', tenantId],
    queryFn:  () => getTenant(tenantId),
    enabled:  !!tenantId,
  })

  const { data: users = [], isLoading: usersLoading } = useQuery({
    queryKey: ['users', tenantId],
    queryFn:  () => getTenantUsers(tenantId),
    enabled:  !!tenantId,
  })

  const createTenantM = useMutation({
    mutationFn: createTenant,
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['tenants'] })
      setShowCreateTenant(false)
      setTenantForm({ slug: '', displayName: '', dbHost: 'postgres', dbPort: 5432 })
      setSelectedTenantId(data.id)
      setToast({ msg: 'Tenant created and database provisioned', type: 'success' })
    },
    onError: (e: Error) => setToast({ msg: e.message, type: 'error' }),
  })

  const addUserM = useMutation({
    mutationFn: (d: AddUserRequest) => addTenantUser(tenantId, d),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users', tenantId] })
      setShowAddUser(false)
      setUserForm(emptyUser)
      setToast({ msg: 'User added successfully', type: 'success' })
    },
    onError: (e: Error) => setToast({ msg: e.message, type: 'error' }),
  })

  const updateRoleM = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: string }) =>
      updateUserRole(tenantId, userId, role),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users', tenantId] })
      setEditUser(null)
      setToast({ msg: 'Role updated', type: 'success' })
    },
    onError: (e: Error) => setToast({ msg: e.message, type: 'error' }),
  })

  const deleteUserM = useMutation({
    mutationFn: (userId: string) => deleteUser(tenantId, userId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users', tenantId] })
      setToast({ msg: 'User removed', type: 'success' })
    },
    onError: (e: Error) => setToast({ msg: e.message, type: 'error' }),
  })

  const roleColor = (role: string) => {
    if (role.includes('super'))   return 'text-red bg-red/10 border-red/20'
    if (role.includes('admin'))   return 'text-amber bg-amber/10 border-amber/20'
    if (role.includes('manager')) return 'text-cyan bg-cyan/10 border-cyan/20'
    return 'text-text-secondary bg-bg-raised border-bg-border'
  }

  const visibleRoles = (roles: string[] | undefined) =>
    (roles ?? []).filter(r =>
      !r.startsWith('default') &&
      !r.startsWith('offline') &&
      !r.startsWith('uma')
    )

  return (
    <ToastProvider>
      <div className="p-6 max-w-5xl mx-auto space-y-6 animate-fade-in">

        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-xl font-semibold text-text-primary">Tenant &amp; Users</h1>
            <p className="text-sm text-text-secondary font-mono mt-0.5">
              Manage your tenant configuration and team access
            </p>
          </div>
          <div className="flex gap-2">
            {isSuperAdmin && (
              <Button variant="outline" size="sm" onClick={() => setShowCreateTenant(true)}>
                + New Tenant
              </Button>
            )}
            {tenantId && (
              <Button size="sm" onClick={() => setShowAddUser(true)}>
                + Add User
              </Button>
            )}
          </div>
        </div>

        {/* Superadmin: tenant switcher */}
        {isSuperAdmin && (
          <Card>
            <CardBody className="flex items-center gap-4 py-3">
              <span className="text-xs font-mono text-text-muted uppercase tracking-widest flex-shrink-0">
                Tenant:
              </span>
              <div className="flex gap-2 flex-wrap">
                {allTenants.length === 0 ? (
                  <Spinner size="sm" />
                ) : (
                  allTenants.map(t => (
                    <button
                      key={t.id}
                      onClick={() => setSelectedTenantId(t.id)}
                      className={`px-3 py-1 rounded-lg text-xs font-mono border transition-all ${
                        selectedTenantId === t.id
                          ? 'bg-cyan/10 border-cyan/30 text-cyan'
                          : 'bg-bg-raised border-bg-border text-text-secondary hover:border-cyan/20 hover:text-text-primary'
                      }`}
                    >
                      {t.displayName}
                      <span className="ml-1.5 opacity-40">{t.slug}</span>
                    </button>
                  ))
                )}
              </div>
            </CardBody>
          </Card>
        )}

        {/* Tenant info card */}
        {tenant && (
          <Card glow>
            <CardHeader>
              <span className="text-sm font-semibold text-text-primary">Tenant Details</span>
              <span className={`text-xs px-2 py-0.5 rounded border font-mono ${
                tenant.status === 'Active'
                  ? 'text-green bg-green/10 border-green/20'
                  : 'text-text-muted bg-bg-raised border-bg-border'
              }`}>
                {tenant.status}
              </span>
            </CardHeader>
            <CardBody>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: 'Display Name', value: tenant.displayName },
                  { label: 'Slug',         value: tenant.slug        },
                  { label: 'Database',     value: tenant.dbName      },
                  { label: 'Created',      value: formatDate(tenant.createdAt) },
                ].map(m => (
                  <div key={m.label}>
                    <p className="text-xs text-text-muted font-mono uppercase tracking-widest">{m.label}</p>
                    <p className="text-sm font-mono text-text-primary mt-1">{m.value}</p>
                  </div>
                ))}
              </div>
              <div className="mt-4 pt-4 border-t border-bg-border">
                <p className="text-xs text-text-muted font-mono uppercase tracking-widest mb-1">Tenant ID</p>
                <p className="text-xs font-mono text-text-secondary bg-bg-base rounded px-2 py-1.5 border border-bg-border inline-block select-all">
                  {tenant.id}
                </p>
              </div>
            </CardBody>
          </Card>
        )}

        {/* Users table */}
        <Card>
          <CardHeader>
            <span className="text-sm font-semibold text-text-primary">Team Members</span>
            <span className="text-xs font-mono text-text-muted">
              {usersLoading ? '…' : `${users.length} member${users.length !== 1 ? 's' : ''}`}
            </span>
          </CardHeader>
          <CardBody className="p-0">
            {!tenantId ? (
              <Empty message="Select a tenant above" />
            ) : usersLoading ? (
              <div className="flex justify-center py-10"><Spinner /></div>
            ) : users.length === 0 ? (
              <Empty message="No users in this tenant" />
            ) : (
              <Table>
                <Thead>
                  <tr>
                    <Th>User</Th>
                    <Th>Email</Th>
                    <Th>Roles</Th>
                    <Th></Th>
                  </tr>
                </Thead>
                <Tbody>
                  {users.map(u => (
                    <Tr key={u.id}>
                      <Td>
                        <div className="flex items-center gap-3">
                          <div className="w-7 h-7 rounded-full bg-cyan/10 border border-cyan/20 flex items-center justify-center text-cyan text-xs font-bold">
                            {u.username?.[0]?.toUpperCase()}
                          </div>
                          <div>
                            <p className="text-sm font-medium text-text-primary">{u.username}</p>
                            <p className="text-xs font-mono text-text-muted">{u.firstName} {u.lastName}</p>
                          </div>
                        </div>
                      </Td>
                      <Td>
                        <span className="text-xs font-mono text-text-secondary">{u.email}</span>
                      </Td>
                      <Td>
                        <div className="flex flex-wrap gap-1">
                          {visibleRoles(u.roles).length === 0 ? (
                            <span className="text-xs font-mono text-text-muted">—</span>
                          ) : (
                            visibleRoles(u.roles).map(r => (
                              <span key={r} className={`text-xs px-2 py-0.5 rounded border font-mono ${roleColor(r)}`}>
                                {r}
                              </span>
                            ))
                          )}
                        </div>
                      </Td>
                      <Td>
                        <div className="flex gap-2 justify-end">
                          <Button
                            variant="outline" size="sm"
                            onClick={() => {
                              setEditUser({ id: u.id, username: u.username })
                              setEditRole(visibleRoles(u.roles)[0] ?? 'tenant-user')
                            }}
                          >
                            Edit Role
                          </Button>
                          <Button
                            variant="danger" size="sm"
                            loading={deleteUserM.isPending}
                            onClick={() => deleteUserM.mutate(u.id)}
                          >
                            Remove
                          </Button>
                        </div>
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            )}
          </CardBody>
        </Card>
      </div>

      {/* Create tenant modal */}
      <Modal open={showCreateTenant} onClose={() => setShowCreateTenant(false)} title="Create New Tenant">
        <form onSubmit={e => { e.preventDefault(); createTenantM.mutate(tenantForm) }} className="space-y-4">
          <Input label="Slug" placeholder="acme"
            value={tenantForm.slug}
            onChange={e => setTenantForm(p => ({ ...p, slug: e.target.value }))} required />
          <Input label="Display Name" placeholder="Acme Corp"
            value={tenantForm.displayName}
            onChange={e => setTenantForm(p => ({ ...p, displayName: e.target.value }))} required />
          <div className="grid grid-cols-2 gap-3">
            <Input label="DB Host" value={tenantForm.dbHost}
              onChange={e => setTenantForm(p => ({ ...p, dbHost: e.target.value }))} required />
            <Input label="DB Port" type="number" value={tenantForm.dbPort}
              onChange={e => setTenantForm(p => ({ ...p, dbPort: Number(e.target.value) }))} required />
          </div>
          <div className="flex justify-end gap-3 mt-2">
            <Button variant="ghost" type="button" onClick={() => setShowCreateTenant(false)}>Cancel</Button>
            <Button type="submit" loading={createTenantM.isPending}>Create &amp; Provision</Button>
          </div>
        </form>
      </Modal>

      {/* Add user modal */}
      <Modal open={showAddUser} onClose={() => setShowAddUser(false)} title="Add Team Member" size="lg">
        <form onSubmit={e => { e.preventDefault(); addUserM.mutate(userForm) }} className="grid grid-cols-2 gap-4">
          <Input label="Username" placeholder="jane-doe" value={userForm.username}
            onChange={e => setUserForm(p => ({ ...p, username: e.target.value }))} required />
          <Input label="Email" type="email" placeholder="jane@acme.com" value={userForm.email}
            onChange={e => setUserForm(p => ({ ...p, email: e.target.value }))} required />
          <Input label="First Name" placeholder="Jane" value={userForm.firstName}
            onChange={e => setUserForm(p => ({ ...p, firstName: e.target.value }))} required />
          <Input label="Last Name" placeholder="Doe" value={userForm.lastName}
            onChange={e => setUserForm(p => ({ ...p, lastName: e.target.value }))} required />
          <Input label="Password" type="password" placeholder="Pass123!" value={userForm.password}
            onChange={e => setUserForm(p => ({ ...p, password: e.target.value }))} required />
          <Select label="Role" options={ROLES} value={userForm.role}
            onChange={e => setUserForm(p => ({ ...p, role: e.target.value }))} />
          <div className="col-span-2 flex justify-end gap-3 mt-2">
            <Button variant="ghost" type="button" onClick={() => setShowAddUser(false)}>Cancel</Button>
            <Button type="submit" loading={addUserM.isPending}>Add Member</Button>
          </div>
        </form>
      </Modal>

      {/* Edit role modal */}
      <Modal open={!!editUser} onClose={() => setEditUser(null)} title={`Change role — ${editUser?.username}`} size="sm">
        <div className="space-y-4">
          <Select label="New Role" options={ROLES} value={editRole}
            onChange={e => setEditRole(e.target.value)} />
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setEditUser(null)}>Cancel</Button>
            <Button
              loading={updateRoleM.isPending}
              onClick={() => editUser && updateRoleM.mutate({ userId: editUser.id, role: editRole })}
            >
              Update Role
            </Button>
          </div>
        </div>
      </Modal>

      {toast && (
        <Toast message={toast.msg} type={toast.type} open={!!toast} onClose={() => setToast(null)} />
      )}
      <ToastViewport />
    </ToastProvider>
  )
}