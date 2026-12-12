import { Check } from 'lucide-react';
import { typePhoto } from '../utils/format';

/**
 * Two-column frame for login and signup: the form on the left, a photo panel
 * with what members get on the right (hidden on phones to keep the form first).
 */
export default function AuthShell({ title, subtitle, photo = 'pilates', children }) {
  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 sm:px-6 lg:grid-cols-2 lg:py-16">
      <div className="mx-auto w-full max-w-md animate-rise">
        <h1 className="text-4xl font-semibold">{title}</h1>
        {subtitle && <p className="mt-2 text-ink-700">{subtitle}</p>}
        <div className="mt-8">{children}</div>
      </div>
      <aside className="relative hidden min-h-[560px] overflow-hidden rounded-[2rem] bg-sage-200 lg:block" aria-hidden="true">
        <img src={typePhoto(photo, 1000)} alt="" className="absolute inset-0 h-full w-full object-cover animate-fade" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/10 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-8 text-white">
          <p className="font-display text-3xl leading-tight">Your goals, your schedule, the right coach.</p>
          <ul className="mt-5 space-y-2.5 text-sm text-white/90">
            {['Classes picked for what you are training for', 'Free cancellation up to 2 hours before class', 'Reminders by email and SMS'].map((t) => (
              <li key={t} className="flex items-center gap-2.5">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-coral-400 text-ink">
                  <Check className="h-3 w-3" strokeWidth={3} />
                </span>
                {t}
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
