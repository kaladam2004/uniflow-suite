/**
 * RectorContractsPage — Executive Read-Only Contract Center (/rector/contracts).
 *
 * Аз ҳамон манбаи маълумот ва компоненти визуалии Financial Control
 * Center-и Super Admin (/super-admin/contracts) сохта шудааст —
 * useContractsData() ва ManagerCenter аз "../ContractsPage" бевосита
 * истифода мешаванд, ҳеҷ коде нусхабардорӣ нашудааст.
 *
 * Фарқ аз саҳифаи Super Admin — воқеан аз рӯи RLS:
 *   student_contracts: sc_select → user_can_view_student() дорои rector
 *     аст (мушоҳидаи умумидонишгоҳӣ), вале sc_modify (INSERT/UPDATE/DELETE)
 *     танҳо super_admin/registrar/dean/vice_dean-ро дар бар мегирад.
 *   Аз ин рӯ ин саҳифа ҳеҷ амали навишт (Пардохт, Баррасӣ/тағйири ҳолат,
 *   тасдиқи чек) намоиш намедиҳад — на аз рӯи интихоби UI, балки зеро
 *   Ректор воқеан ин ҳуқуқро надорад.
 *
 * "Баррасӣ"-и қаблӣ (кушодани диалоги тағйири ҳолат) бо навигатсия ба
 * Document Viewer-и воқеӣ иваз шудааст (/rector/documents/contract/:id) —
 * шартнома ҳамчун ҳуҷҷати расмӣ кушода мешавад, на popup/form.
 */
import { useNavigate } from "react-router-dom";
import { useContractsData, ManagerCenter } from "../ContractsPage";

export default function RectorContractsPage() {
  const navigate = useNavigate();
  const { currentYear, contracts, isLoading, refetch } = useContractsData();

  return (
    <ManagerCenter
      contracts={contracts}
      checkSubmissions={[]}
      isLoading={isLoading}
      currentYear={currentYear}
      canManage={false}
      onReview={(c: { id: string }) => navigate(`/rector/documents/contract/${c.id}`)}
      onPayment={() => {}}
      onCheckApproval={() => {}}
      reviewDialog={null} setReviewDialog={() => {}}
      newStatus="verified" setNewStatus={() => {}}
      reviewNote="" setReviewNote={() => {}}
      updateStatus={{ isPending: false, mutate: () => {} }}
      paymentDialogContract={null} setPaymentDialogContract={() => {}}
      checkApprovalDialog={null} setCheckApprovalDialog={() => {}}
      qc={undefined}
      onRefresh={refetch}
      readOnly
      title="Executive Read-Only Contract Center"
      subtitle={`${currentYear?.name ?? "Соли таҳсил"} · Назорати иҷроия — танҳо мушоҳида`}
      showChecksTab={false}
      showAI={false}
      viewActionLabel="Кушодан ҳамчун ҳуҷҷат"
    />
  );
}
