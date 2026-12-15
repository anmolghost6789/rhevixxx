import { saveJob } from '@/lib/talent/actions'
import { SubmitButton } from '@/components/talent/submit-button'
import { Input } from '@/components/talent/ui/input'
import { Label } from '@/components/talent/ui/label'
import { Textarea } from '@/components/talent/ui/textarea'
import type { Job, User } from '@/lib/talent/types'

export function JobForm({ job, interviewers }: { job?: Job; interviewers: User[] }) {
  return (
    <form action={saveJob} className="space-y-6">
      {job && <input type="hidden" name="id" value={job.id} />}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="title">Role title *</Label>
          <Input id="title" name="title" required defaultValue={job?.title} placeholder="Senior AI Engineer" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="team">Team</Label>
          <Input id="team" name="team" defaultValue={job?.team ?? 'Engineering'} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="location">Location</Label>
          <Input id="location" name="location" defaultValue={job?.location ?? 'Pune, India'} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="mode">Work mode</Label>
          <select
            id="mode"
            name="mode"
            defaultValue={job?.mode ?? 'Hybrid'}
            className="h-9 w-full rounded-md border border-input bg-white px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
          >
            <option>Hybrid</option>
            <option>Remote</option>
            <option>On-site</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="employment">Type</Label>
          <select
            id="employment"
            name="employment"
            defaultValue={job?.employment ?? 'Full-time'}
            className="h-9 w-full rounded-md border border-input bg-white px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
          >
            <option>Full-time</option>
            <option>Contract</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="experience">Experience</Label>
          <Input id="experience" name="experience" defaultValue={job?.experience ?? '4+ years'} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="status">Visibility</Label>
          <select
            id="status"
            name="status"
            defaultValue={job?.status ?? 'draft'}
            className="h-9 w-full rounded-md border border-input bg-white px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
          >
            <option value="draft">Draft — hidden</option>
            <option value="published">Published — live on careers page</option>
            <option value="closed">Closed</option>
          </select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="summary">Short summary</Label>
        <Textarea id="summary" name="summary" rows={2} defaultValue={job?.summary} placeholder="One or two lines that describe the role." />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="responsibilities">Responsibilities (one per line)</Label>
          <Textarea id="responsibilities" name="responsibilities" rows={5} defaultValue={job?.responsibilities.join('\n')} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="requirements">Requirements (one per line)</Label>
          <Textarea id="requirements" name="requirements" rows={5} defaultValue={job?.requirements.join('\n')} />
        </div>
      </div>

      <fieldset className="rounded-card border border-line bg-surface p-4">
        <legend className="px-1 text-[12px] font-semibold text-navy-800">Default interviewer per stage</legend>
        <p className="mb-3 text-[11.5px] text-muted">Leave on auto to assign the least busy interviewer.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="space-y-1">
              <Label htmlFor={`stage${n}`} className="text-[11.5px] text-muted">
                Stage {n}
              </Label>
              <select
                id={`stage${n}`}
                name={`stage${n}`}
                defaultValue={job?.stageInterviewers[String(n)] ?? ''}
                className="h-8 w-full rounded-md border border-input bg-white px-2.5 text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
              >
                <option value="">Auto (least busy)</option>
                {interviewers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </fieldset>

      <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
        <SubmitButton className="rounded-lg bg-brand px-5 hover:bg-brand-dark">{job ? 'Save changes' : 'Create role'}</SubmitButton>
      </div>
    </form>
  )
}
