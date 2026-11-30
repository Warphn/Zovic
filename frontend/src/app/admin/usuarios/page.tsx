"use client"

import * as React from "react"
import { History, ShieldMinus, ShieldPlus, UserX } from "lucide-react"
import { Field, Loading, Notice, Section } from "@/components/admin/panel"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Tooltip } from "@/components/ui/tooltip"
import { changeRoleLabel, groupAccounts, unavailableActions } from "@/lib/admin-user-actions"
import {
  type AdminUser,
  type NewUser,
  useAdminUsers,
  useChangeUserRole,
  useCreateUser,
  useRecentPlays,
  useRemoveUser,
} from "@/lib/api/admin"
import { apiErrorMessage } from "@/lib/api/client"
import { useSession } from "@/lib/auth/client"
import { formatDateTime } from "@/lib/format-date-time"
import { cn } from "@/lib/utils"

const EMPTY_USER: NewUser = { name: "", email: "", password: "", birthdate: "", role: "assinante" }

export default function AdminUsersPage() {
  const { data: session } = useSession()
  const [search, setSearch] = React.useState("")
  const [query, setQuery] = React.useState("")
  const users = useAdminUsers(query)
  const [creating, setCreating] = React.useState(false)
  const [removing, setRemoving] = React.useState<AdminUser | null>(null)
  const [changingRoleOf, setChangingRoleOf] = React.useState<AdminUser | null>(null)
  const [playsOf, setPlaysOf] = React.useState<AdminUser | null>(null)
  const [notice, setNotice] = React.useState<string | null>(null)

  // Search as you type, without one request per keystroke
  React.useEffect(() => {
    const timer = setTimeout(() => setQuery(search), 250)
    return () => clearTimeout(timer)
  }, [search])

  const selfId = Number(session?.user.id)
  const groups = groupAccounts(users.data ?? [])

  return (
    <Section
      title="Contas"
      description="Todas as contas, inclusive as removidas. Remover é soft delete: a pessoa perde o acesso e sai das estatísticas de usuários ativos."
      actions={
        <Button size="lg" onClick={() => setCreating(true)}>
          Nova conta
        </Button>
      }
    >
      <div className="space-y-4">
        <Input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nome ou email"
          aria-label="Buscar contas"
          className="max-w-sm"
        />
        {notice && <Notice tone="info">{notice}</Notice>}
        {users.isError && <Notice>{apiErrorMessage(users.error)}</Notice>}
        {users.isPending ? (
          <Loading />
        ) : users.data && users.data.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma conta encontrada.</p>
        ) : (
          <div className="-mx-2 overflow-x-auto">
            {/* One table for the three sections, so the columns line up across them */}
            <table className="w-full min-w-[52rem] text-sm">
              {ACCOUNT_SECTIONS.map((section, index) => (
                <AccountSection
                  key={section.key}
                  title={section.title}
                  emptyText={section.emptyText}
                  className={section.className}
                  isFirst={index === 0}
                  accounts={groups[section.key]}
                  selfId={selfId}
                  onShowPlays={setPlaysOf}
                  onChangeRole={setChangingRoleOf}
                  onRemove={setRemoving}
                />
              ))}
            </table>
          </div>
        )}
      </div>

      <CreateUserDialog
        open={creating}
        onOpenChange={setCreating}
        onCreated={(user) => {
          setNotice(`Conta de ${user.name} criada. A pessoa já pode entrar com o email e a senha definidos.`)
        }}
      />
      <RemoveUserDialog
        user={removing}
        onClose={() => setRemoving(null)}
        onRemoved={(user) => {
          setNotice(`Conta de ${user.name} removida.`)
        }}
      />
      <ChangeRoleDialog
        user={changingRoleOf}
        isSelf={changingRoleOf?.id === selfId}
        onClose={() => setChangingRoleOf(null)}
        onChanged={(user) => {
          setNotice(
            user.role === "admin"
              ? `${user.name} deixou de ser admin e perdeu o acesso ao painel.`
              : `${user.name} agora é admin e vê o painel ao entrar.`,
          )
        }}
      />
      <RecentPlaysDialog user={playsOf} onClose={() => setPlaysOf(null)} />
    </Section>
  )
}

/** Columns of the accounts table: account, subscription, plays, last play, created at and the 3 actions. */
const ACCOUNT_COLUMNS = 8

/** The table's sections, top to bottom. Admins get a warm background, so they stand apart from subscribers. */
const ACCOUNT_SECTIONS = [
  { key: "admins", title: "Admins", emptyText: "Nenhum admin encontrado.", className: "bg-primary/[0.07]" },
  { key: "subscribers", title: "Assinantes", emptyText: "Nenhum assinante encontrado.", className: undefined },
  { key: "removed", title: "Removidas", emptyText: "Nenhuma conta removida.", className: "text-muted-foreground" },
] as const

/** One section of the table: a header row with the count, then the accounts, or a line saying there are none. */
function AccountSection({
  title,
  emptyText,
  className,
  isFirst,
  accounts,
  selfId,
  onShowPlays,
  onChangeRole,
  onRemove,
}: {
  title: string
  emptyText: string
  className: string | undefined
  /** The sections after the first start with a wide gap: tbody takes no margin, so the title row pads it. */
  isFirst: boolean
  accounts: AdminUser[]
  selfId: number
  onShowPlays: (account: AdminUser) => void
  onChangeRole: (account: AdminUser) => void
  onRemove: (account: AdminUser) => void
}) {
  return (
    <tbody className={className}>
      <tr>
        <th
          colSpan={ACCOUNT_COLUMNS}
          scope="colgroup"
          className={cn("px-2 pb-1 text-left text-lg font-semibold text-foreground", isFirst ? "pt-4" : "pt-14")}
        >
          {title} <span className="text-sm font-normal text-muted-foreground">· {accounts.length.toLocaleString("pt-BR")}</span>
        </th>
      </tr>
      {/* The column names again in each section, so each one reads on its own */}
      <tr className="text-left text-xs text-foreground">
        <th scope="col" className="px-2 py-2 font-semibold">Conta</th>
        <th scope="col" className="px-2 py-2 font-semibold">Assinatura</th>
        <th scope="col" className="px-2 py-2 text-right font-semibold">Reproduções</th>
        <th scope="col" className="px-2 py-2 font-semibold">Última reprodução</th>
        <th scope="col" className="px-2 py-2 font-semibold">Criada em</th>
        {/* One column per action, so each button stays at the same spot on every row */}
        <th scope="col" className="w-px px-1 py-2">
          <span className="sr-only">Reproduções da conta</span>
        </th>
        <th scope="col" className="w-px px-1 py-2">
          <span className="sr-only">Papel de admin</span>
        </th>
        <th scope="col" className="w-px py-2 pr-2 pl-1">
          <span className="sr-only">Remover conta</span>
        </th>
      </tr>
      {accounts.length === 0 ? (
        <tr className="border-t border-border/70">
          <td colSpan={ACCOUNT_COLUMNS} className="px-2 py-3 text-sm text-muted-foreground">
            {emptyText}
          </td>
        </tr>
      ) : (
        accounts.map((account) => (
          <AccountTableRow
            key={account.id}
            account={account}
            selfId={selfId}
            onShowPlays={onShowPlays}
            onChangeRole={onChangeRole}
            onRemove={onRemove}
          />
        ))
      )}
    </tbody>
  )
}

function AccountTableRow({
  account,
  selfId,
  onShowPlays,
  onChangeRole,
  onRemove,
}: {
  account: AdminUser
  selfId: number
  onShowPlays: (account: AdminUser) => void
  onChangeRole: (account: AdminUser) => void
  onRemove: (account: AdminUser) => void
}) {
  const unavailable = unavailableActions(account, selfId)
  return (
    <tr className="border-t border-border/70 align-middle">
      <td className="px-2 py-2.5">
        <div className={account.deletedAt ? "font-medium line-through" : "font-medium"}>{account.name}</div>
        <div className="text-xs text-muted-foreground">{account.email ?? "sem login"}</div>
      </td>
      <td className="px-2 py-2.5">
        {account.subscription ? (
          <>
            <div>{account.subscription.type}</div>
            <div className="text-xs text-muted-foreground">{account.subscription.isManager ? "Gestor" : "Membro"}</div>
          </>
        ) : (
          <span className="whitespace-nowrap text-muted-foreground">Sem plano</span>
        )}
      </td>
      <td className="px-2 py-2.5 text-right tabular-nums">{account.plays.toLocaleString("pt-BR")}</td>
      <td className="px-2 py-2.5 text-muted-foreground">{account.lastPlayAt ? formatDateTime(account.lastPlayAt) : "—"}</td>
      <td className="px-2 py-2.5 text-muted-foreground">{formatDateTime(account.createdAt)}</td>
      <td className="px-1 py-2.5">
        <ActionButton label="Reproduções" unavailableReason={null} onClick={() => onShowPlays(account)}>
          <History />
        </ActionButton>
      </td>
      <td className="px-1 py-2.5">
        <ActionButton label={changeRoleLabel(account)} unavailableReason={unavailable.changeRole} onClick={() => onChangeRole(account)}>
          {account.role === "admin" ? <ShieldMinus /> : <ShieldPlus />}
        </ActionButton>
      </td>
      <td className="py-2.5 pr-2 pl-1">
        <ActionButton label="Remover" unavailableReason={unavailable.remove} isDestructive onClick={() => onRemove(account)}>
          <UserX />
        </ActionButton>
      </td>
    </tr>
  )
}

/**
 * An icon button whose tooltip says what it does. When the action does not apply to the account it
 * stays in place, off, and the tooltip says why. It uses aria-disabled instead of disabled: a
 * disabled button gets no hover nor focus, and the tooltip would never show.
 */
function ActionButton({
  label,
  unavailableReason,
  isDestructive = false,
  onClick,
  children,
}: {
  label: string
  unavailableReason: string | null
  isDestructive?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  const isUnavailable = unavailableReason !== null
  return (
    <Tooltip label={unavailableReason ?? label}>
      <Button
        variant={isDestructive ? "destructive" : "outline"}
        size="icon-lg"
        aria-label={isUnavailable ? `${label}: ${unavailableReason}` : label}
        aria-disabled={isUnavailable || undefined}
        className={isUnavailable ? "cursor-not-allowed opacity-40" : undefined}
        onClick={isUnavailable ? undefined : onClick}
      >
        {children}
      </Button>
    </Tooltip>
  )
}

function CreateUserDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: (user: AdminUser) => void
}) {
  const [form, setForm] = React.useState<NewUser>(EMPTY_USER)
  const [error, setError] = React.useState<string | null>(null)
  const [saving, setSaving] = React.useState(false)
  const createUser = useCreateUser()

  const set = (field: keyof NewUser) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((current) => ({ ...current, [field]: e.target.value }))

  const close = (next: boolean) => {
    onOpenChange(next)
    if (!next) {
      setForm(EMPTY_USER)
      setError(null)
    }
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (form.password.length < 8) {
      setError("A senha precisa ter pelo menos 8 caracteres.")
      return
    }
    setSaving(true)
    try {
      const user = await createUser.mutateAsync(form)
      onCreated(user)
      close(false)
    } catch (err) {
      setError(apiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nova conta</DialogTitle>
          <DialogDescription>A conta entra com login por email e senha. Passe a senha para a pessoa por um canal seguro.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <Field label="Nome" id="new-name">
            <Input id="new-name" required value={form.name} onChange={set("name")} maxLength={150} />
          </Field>
          <Field label="Email" id="new-email">
            <Input id="new-email" type="email" required value={form.email} onChange={set("email")} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Senha" id="new-password">
              <Input id="new-password" type="password" required minLength={8} maxLength={128} value={form.password} onChange={set("password")} />
            </Field>
            <Field label="Data de nascimento" id="new-birthdate">
              <Input id="new-birthdate" type="date" required value={form.birthdate} onChange={set("birthdate")} />
            </Field>
          </div>
          <Field label="Papel" id="new-role">
            <select
              id="new-role"
              value={form.role}
              onChange={set("role")}
              className="flex h-9 w-full rounded-md border border-input bg-surface/90 px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
            >
              <option value="assinante">Assinante</option>
              <option value="admin">Admin</option>
            </select>
          </Field>
          {error && <Notice>{error}</Notice>}
          <DialogFooter>
            <Button type="button" variant="ghost" size="lg" onClick={() => close(false)}>
              Cancelar
            </Button>
            <Button type="submit" size="lg" disabled={saving}>
              {saving ? "Criando…" : "Criar conta"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function RemoveUserDialog({
  user,
  onClose,
  onRemoved,
}: {
  user: AdminUser | null
  onClose: () => void
  onRemoved: (user: AdminUser) => void
}) {
  const [error, setError] = React.useState<string | null>(null)
  const [saving, setSaving] = React.useState(false)
  const removeUser = useRemoveUser()

  const close = () => {
    setError(null)
    onClose()
  }

  const confirm = async () => {
    if (!user) return
    setSaving(true)
    try {
      await removeUser.mutateAsync(user.id)
      onRemoved(user)
      close()
    } catch (err) {
      setError(apiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={user !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Remover a conta de {user?.name}?</DialogTitle>
          <DialogDescription>
            As sessões abertas são encerradas e a pessoa não consegue mais entrar. O histórico (reproduções, playlists) fica guardado.
          </DialogDescription>
        </DialogHeader>
        {error && <Notice>{error}</Notice>}
        <DialogFooter>
          <Button variant="ghost" size="lg" onClick={close}>
            Cancelar
          </Button>
          <Button variant="destructive" size="lg" onClick={confirm} disabled={saving}>
            {saving ? "Removendo…" : "Remover conta"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Gives or takes the admin role (HU-27). The API refuses to take it from the last admin. */
function ChangeRoleDialog({
  user,
  isSelf,
  onClose,
  onChanged,
}: {
  user: AdminUser | null
  isSelf: boolean
  onClose: () => void
  /** Called with the user as it was before the change. */
  onChanged: (user: AdminUser) => void
}) {
  const [error, setError] = React.useState<string | null>(null)
  const [saving, setSaving] = React.useState(false)
  const changeRole = useChangeUserRole()
  const isPromoting = user?.role !== "admin"

  const close = () => {
    setError(null)
    onClose()
  }

  const confirm = async () => {
    if (!user) return
    setSaving(true)
    try {
      await changeRole.mutateAsync({ id: user.id, role: isPromoting ? "admin" : "assinante" })
      onChanged(user)
      close()
    } catch (requestError) {
      setError(apiErrorMessage(requestError))
    } finally {
      setSaving(false)
    }
  }

  const description = isPromoting
    ? "A pessoa passa a ver o painel de admin e pode gerenciar contas, conteúdo e denúncias."
    : isSelf
      ? "Você perde o acesso ao painel na hora. Só outro admin consegue devolver o papel."
      : "A pessoa perde o acesso ao painel na próxima ação e volta a ser assinante."

  return (
    <Dialog open={user !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {isPromoting ? `Tornar ${user?.name} admin?` : isSelf ? "Tirar o seu papel de admin?" : `Tirar o papel de admin de ${user?.name}?`}
          </DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {error && <Notice>{error}</Notice>}
        <DialogFooter>
          <Button variant="ghost" size="lg" onClick={close}>
            Cancelar
          </Button>
          <Button variant={isPromoting ? "default" : "destructive"} size="lg" onClick={confirm} disabled={saving}>
            {saving ? "Salvando…" : isPromoting ? "Tornar admin" : "Remover admin"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function RecentPlaysDialog({ user, onClose }: { user: AdminUser | null; onClose: () => void }) {
  const plays = useRecentPlays(user?.id ?? null)

  return (
    <Dialog open={user !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Reproduções recentes</DialogTitle>
          <DialogDescription>{user?.name}: as últimas 50, da mais recente para a mais antiga.</DialogDescription>
        </DialogHeader>
        {plays.isError ? (
          <Notice>{apiErrorMessage(plays.error)}</Notice>
        ) : plays.isPending ? (
          <Loading />
        ) : plays.data?.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma reprodução registrada.</p>
        ) : (
          <ol className="max-h-[60vh] space-y-0.5 overflow-y-auto">
            {plays.data?.map((play, index) => (
              <li key={`${play.at}-${index}`} className="flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 hover:bg-muted/20">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">
                    {play.musicName}
                    {play.musicDeleted && <span className="ml-1.5 text-xs font-normal text-destructive">(removida)</span>}
                  </div>
                  <div className="truncate text-xs text-muted-foreground">{play.artists.join(", ")}</div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-xs tabular-nums text-muted-foreground">{formatDateTime(play.at)}</div>
                  {play.event === "music_skip" && <div className="text-xs text-muted-foreground">pulada</div>}
                </div>
              </li>
            ))}
          </ol>
        )}
      </DialogContent>
    </Dialog>
  )
}
