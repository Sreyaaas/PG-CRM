import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm, useWatch, type UseFormRegisterReturn } from 'react-hook-form'
import { useNavigate, useParams } from 'react-router-dom'
import { ApiError, apiClient } from '@/api/client'
import { useToast } from '@/components/Toast'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field } from '@/components/ui/field'
import { Input, MoneyInput, Select, Textarea } from '@/components/ui/input'
import { LoadingRows, Notice, PageHeader } from '@/components/ui/misc'
import { useOrgId, usePropertyQuery, type Property } from './api'
import {
  DEFAULT_FORM_VALUES,
  formValuesToBody,
  propertySchema,
  propertyToFormValues,
  type PropertyFormValues,
} from './propertyForm'

function TextInput({
  id,
  reg,
  numeric,
  money,
  placeholder,
}: {
  id: string
  reg: UseFormRegisterReturn
  numeric?: boolean
  money?: boolean
  placeholder?: string
}) {
  if (money) return <MoneyInput id={id} placeholder={placeholder} {...reg} />
  return (
    <Input
      id={id}
      type="text"
      inputMode={numeric ? 'numeric' : undefined}
      enterKeyHint="next"
      placeholder={placeholder}
      className={numeric ? 'tabular-nums' : undefined}
      {...reg}
    />
  )
}

function PropertyForm({ property }: { property?: Property }) {
  const orgId = useOrgId()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { showToast } = useToast()

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<PropertyFormValues>({
    resolver: zodResolver(propertySchema),
    defaultValues: property ? propertyToFormValues(property) : DEFAULT_FORM_VALUES,
  })
  const lateMode = useWatch({ control, name: 'late_fee_mode' })
  const approver = useWatch({ control, name: 'approver' })

  const saveMutation = useMutation({
    mutationFn: async (values: PropertyFormValues) => {
      const body = formValuesToBody(values)
      const header = { 'x-org-id': orgId }
      if (property) {
        const { data } = await apiClient.PATCH('/api/v1/properties/{property_id}', {
          params: { path: { property_id: property.id }, header },
          body,
        })
        if (!data) throw new Error('Empty response')
        return data
      }
      const { data } = await apiClient.POST('/api/v1/properties', { params: { header }, body })
      if (!data) throw new Error('Empty response')
      return data
    },
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: ['properties'] })
      showToast(property ? 'Property saved' : 'Property created', 'success')
      navigate(`/owner/properties/${saved.id}`)
    },
    onError: (err) => {
      showToast(err instanceof ApiError ? err.message : 'Unable to save property.', 'error')
    },
  })

  const backTo = property ? `/owner/properties/${property.id}` : '/owner/properties'

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        back={{ to: backTo, label: 'Back' }}
        title={property ? 'Edit property' : 'Add property'}
      />

      <form
        onSubmit={handleSubmit((v) => saveMutation.mutate(v))}
        className="flex max-w-xl flex-col gap-5"
        noValidate
      >
        <Card className="flex flex-col gap-4 p-4 sm:p-5">
          <Field id="p-name" label="Name *" error={errors.name?.message}>
            <TextInput id="p-name" reg={register('name')} placeholder="Sunrise PG" />
          </Field>
          <Field id="p-locality" label="Locality" error={errors.locality?.message}>
            <TextInput id="p-locality" reg={register('locality')} placeholder="HSR Layout" />
          </Field>
          <Field id="p-address" label="Address" error={errors.address?.message}>
            <TextInput id="p-address" reg={register('address')} />
          </Field>
          <Field
            id="p-due-day"
            label="Rent due by day of month"
            hint="Rent is for the calendar month and shows as overdue after this day"
            error={errors.rent_due_day?.message}
          >
            <TextInput id="p-due-day" numeric reg={register('rent_due_day')} />
          </Field>
        </Card>

        <MoreSection
          title="Joining charges and notice"
          summary="Deposit, maintenance, exit deduction, notice day, daily rate"
          open={Boolean(property) || hasError(errors, BILLING_FIELDS)}
        >
          <Field id="p-deposit" label="Security deposit (refundable)" error={errors.security_deposit?.message}>
            <TextInput id="p-deposit" money reg={register('security_deposit')} placeholder="0" />
          </Field>
          <Field
            id="p-maint"
            label="Maintenance charge at joining (one-time, not refundable)"
            error={errors.maintenance_charge?.message}
          >
            <TextInput id="p-maint" money reg={register('maintenance_charge')} placeholder="0" />
          </Field>
          <Field
            id="p-exit"
            label="Exit deduction"
            hint="Deducted from deposit at move-out; residents accept this amount on Day 1"
            error={errors.exit_deduction?.message}
          >
            <TextInput id="p-exit" money reg={register('exit_deduction')} placeholder="0" />
          </Field>
          <Field
            id="p-notice-day"
            label="Notice deadline day"
            hint="Residents who give notice on or before this day leave at the end of that month; later notice means they also pay the next month"
            error={errors.notice_deadline_day?.message}
          >
            <TextInput id="p-notice-day" numeric reg={register('notice_deadline_day')} />
          </Field>
          <Field id="p-daily" label="Short-term daily rate" error={errors.short_term_daily_rate?.message}>
            <TextInput id="p-daily" money reg={register('short_term_daily_rate')} placeholder="500" />
          </Field>
        </MoreSection>

        <MoreSection
          title="Late fee and new tenants"
          summary="Late fee after the due day, who approves new tenants"
          open={Boolean(property) || hasError(errors, LATE_FIELDS)}
        >
          <Field
            id="p-late-mode"
            label="Late fee"
            hint="Added from the day after the due day until the rent is paid. Only you can cancel one"
          >
            <Select id="p-late-mode" {...register('late_fee_mode')}>
              <option value="off">No late fee</option>
              <option value="per_day">A fixed amount for each day late</option>
              <option value="once">A fixed amount, once</option>
            </Select>
          </Field>
          {lateMode !== 'off' && (
            <Field
              id="p-late-fee"
              label={lateMode === 'per_day' ? 'Late fee per day' : 'Late fee'}
              error={errors.late_fee?.message}
            >
              <TextInput id="p-late-fee" money reg={register('late_fee')} placeholder="100" />
            </Field>
          )}
          {lateMode === 'per_day' && (
            <Field
              id="p-late-cap"
              label="Most the late fee can add up to"
              hint="Leave empty for no limit"
              error={errors.late_fee_cap?.message}
            >
              <TextInput id="p-late-cap" money reg={register('late_fee_cap')} placeholder="No limit" />
            </Field>
          )}
          <Field
            id="p-approver"
            label="Who approves new tenants?"
            hint={
              approver === 'owner'
                ? "Every new tenant comes to you. Caretakers can see requests but can't approve or reject them"
                : "The caretaker checks in tenants at the bed's rent. A lower rent is a discount, and only you can approve it"
            }
          >
            <Select id="p-approver" {...register('approver')}>
              <option value="caretaker">Caretaker approves normal check-ins, discounts only by me</option>
              <option value="owner">Only me</option>
            </Select>
          </Field>
        </MoreSection>

        <MoreSection
          title="Payment fallback and house rules"
          summary="Backup UPI ID, bank details, rules residents see"
          open={Boolean(property) || hasError(errors, OTHER_FIELDS)}
        >
          <Field id="p-fallback" label="Fallback UPI ID" error={errors.fallback_upi_id?.message}>
            <Input
              id="p-fallback"
              type="text"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="next"
              placeholder="name@bank"
              {...register('fallback_upi_id')}
            />
          </Field>
          <Field id="p-bank" label="Bank details" error={errors.bank_details?.message}>
            <Textarea id="p-bank" rows={3} {...register('bank_details')} />
          </Field>
          <Field id="p-rules" label="House rules" error={errors.house_rules?.message}>
            <Textarea id="p-rules" rows={4} {...register('house_rules')} />
          </Field>
        </MoreSection>

        <Button type="submit" size="lg" block disabled={saveMutation.isPending}>
          {saveMutation.isPending ? 'Saving…' : property ? 'Save changes' : 'Create property'}
        </Button>
      </form>
    </div>
  )
}

const BILLING_FIELDS = [
  'security_deposit',
  'maintenance_charge',
  'exit_deduction',
  'notice_deadline_day',
  'short_term_daily_rate',
] as const
const OTHER_FIELDS = ['fallback_upi_id', 'bank_details', 'house_rules'] as const
const LATE_FIELDS = ['late_fee', 'late_fee_cap'] as const

function hasError(errors: Record<string, unknown>, fields: readonly string[]): boolean {
  return fields.some((f) => Boolean(errors[f]))
}

/** Progressive disclosure: the essentials stay on screen, the rest opens on demand (always open when editing). */
function MoreSection({
  title,
  summary,
  open,
  children,
}: {
  title: string
  summary: string
  open: boolean
  children: React.ReactNode
}) {
  return (
    <details
      open={open || undefined}
      className="group rounded-card border border-line bg-surface shadow-xs [&[open]>summary_svg]:rotate-180"
    >
      <summary className="flex min-h-15 cursor-pointer list-none items-center gap-3 px-4 py-3 sm:px-5 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold text-ink">{title}</span>
          <span className="block text-[13px] text-muted">{summary}</span>
        </span>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-4 shrink-0 text-muted transition-transform"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </summary>
      <div className="flex flex-col gap-4 border-t border-line px-4 pb-5 pt-4 sm:px-5">{children}</div>
    </details>
  )
}

export function PropertyCreatePage() {
  return <PropertyForm />
}

export function PropertyEditPage() {
  const { propertyId } = useParams()
  const query = usePropertyQuery(propertyId)

  if (query.isLoading) {
    return (
      <Card>
        <LoadingRows label="Loading property…" />
      </Card>
    )
  }
  if (query.isError || !query.data) {
    return (
      <Notice role="alert">
        {query.error instanceof ApiError ? query.error.message : 'Unable to load property.'}
      </Notice>
    )
  }
  return <PropertyForm key={query.data.updated_at} property={query.data} />
}
