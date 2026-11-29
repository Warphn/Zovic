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

/** The text of the role button, the same one the button had before it became an icon. */
export function changeRoleLabel(account: AccountRow): string {
  return account.role === "admin" ? "Remover admin" : "Tornar admin"
}
