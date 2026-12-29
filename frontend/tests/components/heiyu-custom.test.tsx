import { describe, expect, it, vi, afterEach } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { AppRoutes } from '@/App'
import { WorkspaceShell } from '@/components/shared/WorkspaceShell'

const mockState = vi.hoisted(() => ({
  loaded: true,
  isLoggedIn: false,
  isAdmin: false,
  user: null as any,
  config: {
    site_name: '黑羽短腿机场',
    registration_open: true,
    register_mode: 'open',
    email_verify_required: true,
    email_enabled: true,
    oauth2_enabled: true,
    oauth2_name: '统一认证',
    brand_icon_data_uri: '',
  } as any,
  apiGet: vi.fn(async () => ({})),
  apiPost: vi.fn(async () => ({})),
  logout: vi.fn(),
}))

vi.mock('@/api', () => ({
  apiGet: mockState.apiGet,
  apiPost: mockState.apiPost,
  apiList: vi.fn(async () => []),
  getStoredToken: () => '',
  setStoredToken: vi.fn(),
  setUnauthorizedHandler: vi.fn(),
}))

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    token: '',
    user: mockState.user,
    loaded: mockState.loaded,
    isLoggedIn: mockState.isLoggedIn,
    isAdmin: mockState.isAdmin,
    login: vi.fn(),
    register: vi.fn(),
    fetchMe: vi.fn(),
    logout: mockState.logout,
    loginFromCookie: vi.fn(),
  }),
}))

vi.mock('@/contexts/ConfigContext', () => ({
  useConfig: () => ({
    config: mockState.config,
    fetchConfig: vi.fn(),
    updateLocalConfig: vi.fn(),
  }),
}))

vi.mock('@/contexts/ThemeContext', () => ({
  PERSONAL_PALETTES: [],
  useTheme: () => ({
    effectiveSiteTheme: { layout: {} },
    trialSiteTheme: null,
    stopTrialSiteTheme: vi.fn(),
  }),
}))

vi.mock('@/contexts/ToastContext', () => ({
  useToast: () => ({
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  }),
}))

vi.mock('@/pages/PublicHome', () => ({
  PublicHome: () => <div>PUBLIC_HOME_MONITOR</div>,
}))

vi.mock('@/pages/user/UserDashboard', () => ({
  UserDashboard: () => <div>USER_DASHBOARD_VIEW</div>,
}))

vi.mock('@/pages/admin/StaffConsole', () => ({
  StaffConsole: () => <div>STAFF_CONSOLE_VIEW</div>,
}))

function CurrentLocation() {
  const { pathname, search } = useLocation()
  return <output aria-label="current location">{pathname + search}</output>
}

afterEach(() => {
  mockState.loaded = true
  mockState.isLoggedIn = false
  mockState.isAdmin = false
  mockState.user = null
  mockState.apiGet.mockClear()
  mockState.apiPost.mockClear()
})

describe('heiyu-custom React frontend customizations', () => {
  it('redirects unauthenticated / to standalone /login page with branding and OAuth2', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>,
    )
    expect(await screen.findByText('黑羽短腿机场')).toBeInTheDocument()
    expect(screen.getByText('安全连接，从这里开始')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /使用 统一认证 登录/ })).toBeInTheDocument()
  })

  it('redirects non-admin authenticated user on / to /dashboard', async () => {
    mockState.isLoggedIn = true
    mockState.isAdmin = false
    mockState.user = { id: 2, username: 'alice', email: 'a@example.com', email_verified: true, is_admin: false }
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>,
    )
    expect(await screen.findByText('USER_DASHBOARD_VIEW')).toBeInTheDocument()
  })

  it('allows admin user to view PublicHome on /', async () => {
    mockState.isLoggedIn = true
    mockState.isAdmin = true
    mockState.user = { id: 1, username: 'admin', email: 'admin@example.com', email_verified: true, is_admin: true }
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>,
    )
    expect(await screen.findByText('PUBLIC_HOME_MONITOR')).toBeInTheDocument()
  })

  it('preserves the admin destination in the standalone login URL', async () => {
    render(
      <MemoryRouter initialEntries={['/admin?checklist=1']}>
        <AppRoutes />
        <CurrentLocation />
      </MemoryRouter>,
    )
    await waitFor(() => expect(screen.getByLabelText('current location')).toHaveTextContent(
      '/login?redirect=%2Fadmin%3Fchecklist%3D1',
    ))
  })

  it.each([
    ['operator', 'STAFF_CONSOLE_VIEW'],
    ['auditor', 'STAFF_CONSOLE_VIEW'],
    ['', 'USER_DASHBOARD_VIEW'],
  ])('redirects non-admin with staff role "%s" from an admin route', async (staffRole, view) => {
    mockState.isLoggedIn = true
    mockState.user = { id: 2, username: 'alice', email_verified: true, is_admin: false, staff_role: staffRole }
    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AppRoutes />
      </MemoryRouter>,
    )
    expect(await screen.findByText(view)).toBeInTheDocument()
  })

  it('shows email unverified banner with resend button and hides it when email_gate_exempt is true', async () => {
    mockState.isLoggedIn = true
    mockState.isAdmin = false
    mockState.user = {
      id: 3,
      username: 'bob',
      email: 'bob@example.com',
      email_verified: false,
      email_gate_exempt: false,
      is_admin: false,
    }
    const { unmount } = render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <WorkspaceShell mode="user">
          <div>BODY</div>
        </WorkspaceShell>
      </MemoryRouter>,
    )
    expect(await screen.findByText('邮箱尚未验证')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '重发验证邮件' }))
    await waitFor(() => expect(mockState.apiPost).toHaveBeenCalledWith('/api/user/resend-verify'))
    expect(await screen.findByText('验证邮件已发送，请查收')).toBeInTheDocument()
    unmount()

    mockState.user = { ...mockState.user, email_gate_exempt: true }
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <WorkspaceShell mode="user">
          <div>BODY</div>
        </WorkspaceShell>
      </MemoryRouter>,
    )
    expect(screen.queryByText('邮箱尚未验证')).not.toBeInTheDocument()
  })
})
