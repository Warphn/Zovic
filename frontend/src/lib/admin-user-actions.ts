// As ações da tabela de contas do painel (HU-26 e HU-27). Todas aparecem em todas as linhas, para
// ficarem alinhadas; quando uma não vale para a conta, o botão fica desligado e diz o porquê.
// A API confere as mesmas regras: isto só evita um clique que daria erro.

/** What the checks need from a row of the accounts table. */
export interface AccountRow {
  id: number
  role: "admin" | "assinante"
  deletedAt: string | null
}

/** Why each action is off for the account, or null when it is available. */
export interface UnavailableActions {
  changeRole: string | null
  remove: string | null
}

export function unavailableActions(account: AccountRow, selfId: number): UnavailableActions {
  return {
    changeRole: account.deletedAt ? "Esta conta foi removida e não pode mudar de papel." : null,
    remove: account.deletedAt
      ? "Esta conta já foi removida."
      : account.id === selfId
        ? "Você não pode remover a sua própria conta."
        : null,
  }
}

/** The accounts split the way the table shows them: active admins, active subscribers and removed ones. */
export interface AccountGroups<Account extends AccountRow> {
  admins: Account[]
  subscribers: Account[]
  removed: Account[]
}

/** Splits the accounts into the table's sections, keeping the order the API sent them in. */
export function groupAccounts<Account extends AccountRow>(accounts: Account[]): AccountGroups<Account> {
  return {
    admins: accounts.filter((account) => !account.deletedAt && account.role === "admin"),
    subscribers: accounts.filter((account) => !account.deletedAt && account.role !== "admin"),
    removed: accounts.filter((account) => account.deletedAt !== null),
  }
}

/** The text of the role button, the same one the button had before it became an icon. */
export function changeRoleLabel(account: AccountRow): string {
  return account.role === "admin" ? "Remover admin" : "Tornar admin"
}
