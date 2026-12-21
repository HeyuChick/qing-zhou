import React, { useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { ExternalLink, KeyRound, LogIn, UserPlus } from 'lucide-react'
import { BrandMark } from '@/components/shared/BrandMark'
import { LoadingState } from '@/components/shared/EmptyState'
import { Button } from '@/components/ui/button'
import { Input, SecretInput } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuth } from '@/contexts/AuthContext'
import { useConfig } from '@/contexts/ConfigContext'
import { useToast } from '@/contexts/ToastContext'
import { apiPost } from '@/api'

function safeRedirectTarget(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw === '/login' || raw.startsWith('/login?')) {
    return '/dashboard'
  }
  return raw
}

export function LoginPage() {
  const { loaded, isLoggedIn, login, register } = useAuth()
  const { config } = useConfig()
  const toast = useToast()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const redirectTo = safeRedirectTarget(searchParams.get('redirect'))
  const canRegister = config.registration_open !== false && config.register_mode !== 'closed'
  const inviteRequired = config.register_mode === 'code'
  const emailRequired = !inviteRequired && config.email_verify_required

  const [tab, setTab] = useState<'login' | 'register' | 'forgot'>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [registerUsername, setRegisterUsername] = useState('')
  const [registerPassword, setRegisterPassword] = useState('')
  const [email, setEmail] = useState('')
  const [regCode, setRegCode] = useState('')
  const [forgotEmail, setForgotEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [oauthLoading, setOauthLoading] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')

  if (!loaded) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <LoadingState text="正在恢复会话…" />
      </div>
    )
  }

  if (isLoggedIn) {
    return <Navigate to={redirectTo} replace />
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setInfo('')
    setSubmitting(true)
    try {
      await login(username.trim(), password)
      toast.success('登录成功')
      navigate(redirectTo, { replace: true })
    } catch (err: any) {
      setError(err?.message || '登录失败')
    } finally {
      setSubmitting(false)
    }
  }

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setInfo('')
    setSubmitting(true)
    try {
      const res = await register(
        registerUsername.trim(),
        registerPassword,
        regCode.trim() || undefined,
        email.trim() || undefined,
      )
      setRegisterPassword('')
      if (res?.need_verify || !res?.token) {
        setUsername(registerUsername.trim())
        setPassword('')
        setInfo(res?.message || '注册成功，请查收验证邮件后再登录。')
        setTab('login')
      } else {
        toast.success('注册并登录成功')
        navigate(redirectTo, { replace: true })
      }
    } catch (err: any) {
      setError(err?.message || '注册失败')
    } finally {
      setSubmitting(false)
    }
  }

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!config.email_enabled || submitting) return
    setError('')
    setInfo('')
    setSubmitting(true)
    try {
      await apiPost('/api/auth/forgot', { email: forgotEmail.trim() })
      setInfo('如果该邮箱已绑定账户，重置密码链接将发送至您的邮箱。')
    } catch (err: any) {
      setError(err?.message || '发送失败')
    } finally {
      setSubmitting(false)
    }
  }

  const handleOAuth = async () => {
    setError('')
    setOauthLoading(true)
    try {
      const res = await apiPost<{ authorization_url: string }>('/api/auth/oauth2/start', {})
      if (!res?.authorization_url) throw new Error('认证中心未返回授权地址')
      window.location.assign(res.authorization_url)
    } catch (err: any) {
      setError(err?.message || '发起第三方登录失败')
    } finally {
      setOauthLoading(false)
    }
  }

  const siteName = config.site_name || '黑羽短腿机场'

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background p-6">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-7 shadow-lg">
        <div className="mb-6 flex items-center justify-center gap-3">
          <div className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl border border-border bg-muted/50">
            {config.brand_icon_data_uri ? (
              <img src={config.brand_icon_data_uri} alt={siteName} className="h-full w-full object-contain" />
            ) : (
              <BrandMark name={siteName} size={42} className="border-0 bg-transparent text-foreground" />
            )}
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold tracking-tight text-foreground">{siteName}</h1>
            <p className="text-xs text-muted-foreground">安全连接，从这里开始</p>
          </div>
        </div>

        <Tabs value={tab} onValueChange={(v) => { setTab(v as 'login' | 'register' | 'forgot'); setError(''); setInfo('') }}>
          <TabsList className="w-full">
            <TabsTrigger value="login" className="flex-1">
              <LogIn className="h-3.5 w-3.5" /> 登录
            </TabsTrigger>
            {canRegister && (
              <TabsTrigger value="register" className="flex-1">
                <UserPlus className="h-3.5 w-3.5" /> 注册
              </TabsTrigger>
            )}
            <TabsTrigger value="forgot" className="flex-1">
              <KeyRound className="h-3.5 w-3.5" /> 找回密码
            </TabsTrigger>
          </TabsList>

          {error && (
            <div role="alert" className="mt-3 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-[var(--status-danger)]">
              {error}
            </div>
          )}
          {info && (
            <div role="status" className="mt-3 rounded-md border border-border bg-muted px-3 py-2 text-xs text-foreground">
              {info}
            </div>
          )}

          <TabsContent value="login" className="mt-4">
            <form onSubmit={handleLogin} className="space-y-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="login-page-user">用户名或邮箱</Label>
                <Input
                  id="login-page-user"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="请输入用户名或邮箱"
                  autoComplete="username"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="login-page-pass">密码</Label>
                <SecretInput
                  id="login-page-pass"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="请输入密码"
                  autoComplete="current-password"
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={submitting || oauthLoading}>
                {submitting ? '登录中…' : '登录'}
              </Button>
              {config.oauth2_enabled && (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  disabled={submitting || oauthLoading}
                  onClick={handleOAuth}
                >
                  <ExternalLink className="h-4 w-4" />
                  {oauthLoading ? '跳转中…' : `使用 ${config.oauth2_name || '认证中心'} 登录`}
                </Button>
              )}
            </form>
          </TabsContent>

          {canRegister && (
            <TabsContent value="register" className="mt-4">
              <form onSubmit={handleRegister} className="space-y-3.5">
                <div className="space-y-1.5">
                  <Label htmlFor="login-page-reg-user">用户名</Label>
                  <Input
                    id="login-page-reg-user"
                    value={registerUsername}
                    onChange={(e) => setRegisterUsername(e.target.value)}
                    placeholder="请输入用户名"
                    autoComplete="username"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="login-page-reg-pass">密码</Label>
                  <SecretInput
                    id="login-page-reg-pass"
                    value={registerPassword}
                    onChange={(e) => setRegisterPassword(e.target.value)}
                    placeholder="请输入密码（至少 6 位）"
                    autoComplete="new-password"
                    minLength={6}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="login-page-reg-email">
                    邮箱{emailRequired ? '（必填）' : '（可选）'}
                  </Label>
                  <Input
                    id="login-page-reg-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="请输入邮箱"
                    required={emailRequired}
                  />
                </div>
                {inviteRequired && (
                  <div className="space-y-1.5">
                    <Label htmlFor="login-page-reg-code">注册邀请码</Label>
                    <Input
                      id="login-page-reg-code"
                      value={regCode}
                      onChange={(e) => setRegCode(e.target.value)}
                      placeholder="请输入注册码"
                      required
                    />
                  </div>
                )}
                <Button type="submit" className="w-full" disabled={submitting}>
                  {submitting ? '提交中…' : '创建账户'}
                </Button>
              </form>
            </TabsContent>
          )}

          <TabsContent value="forgot" className="mt-4">
            {!config.email_enabled ? (
              <p className="rounded-md bg-muted px-3 py-4 text-center text-sm leading-relaxed text-muted-foreground">
                本站未配置邮件服务，无法自助重置密码。
                <br />
                请联系管理员帮你重置。
              </p>
            ) : (
              <form onSubmit={handleForgot} className="space-y-3.5">
                <div className="space-y-1.5">
                  <Label htmlFor="login-page-forgot-email">绑定邮箱</Label>
                  <Input
                    id="login-page-forgot-email"
                    type="email"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="输入账户绑定的邮箱地址"
                    required
                  />
                </div>
                <Button type="submit" className="w-full" disabled={submitting}>
                  {submitting ? '发送中…' : '发送重置邮件'}
                </Button>
              </form>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
