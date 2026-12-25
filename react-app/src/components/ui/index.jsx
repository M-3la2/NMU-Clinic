import React from 'react';

const BUTTON_VARIANTS = {
    primary: 'bg-cyan-700 hover:bg-cyan-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white shadow-sm',
    accent: 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm',
    secondary: 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800',
    ghost: 'bg-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800',
    destructive: 'bg-red-600 hover:bg-red-700 text-white shadow-sm',
};

const BUTTON_SIZES = {
    sm: 'h-9 px-3.5 text-xs rounded-lg gap-1.5',
    md: 'h-11 px-5 text-sm rounded-xl gap-2',
    lg: 'h-12 px-6 text-sm rounded-xl gap-2',
    icon: 'h-11 w-11 rounded-xl justify-center',
};

export function Button({
    variant = 'primary',
    size = 'md',
    className = '',
    children,
    type = 'button',
    ...props
}) {
    return (
        <button
            type={type}
            className={`inline-flex items-center justify-center font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950 disabled:opacity-50 disabled:pointer-events-none ${BUTTON_VARIANTS[variant] || BUTTON_VARIANTS.primary} ${BUTTON_SIZES[size] || BUTTON_SIZES.md} ${className}`}
            {...props}
        >
            {children}
        </button>
    );
}

export function Card({ className = '', children, ...props }) {
    return (
        <div
            className={`bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] ${className}`}
            {...props}
        >
            {children}
        </div>
    );
}

const BADGE_VARIANTS = {
    neutral: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
    primary: 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-800 dark:text-cyan-300 border-cyan-200/70 dark:border-cyan-800/60',
    success: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-800/60',
    warning: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200/70 dark:border-amber-800/60',
    destructive: 'bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 border-red-200/70 dark:border-red-800/60',
};

export function Badge({ variant = 'neutral', className = '', children }) {
    return (
        <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg border whitespace-nowrap ${BADGE_VARIANTS[variant] || BADGE_VARIANTS.neutral} ${className}`}
        >
            {children}
        </span>
    );
}

export function Skeleton({ className = '' }) {
    return (
        <div
            aria-hidden="true"
            className={`animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-800 ${className}`}
        />
    );
}

export function EmptyState({ icon = 'inbox', title, description, action }) {
    return (
        <div className="flex flex-col items-center justify-center text-center py-12 px-6">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 flex items-center justify-center mb-4">
                <span className="material-symbols-outlined text-3xl" aria-hidden="true">{icon}</span>
            </div>
            <h4 className="text-base font-bold text-slate-800 dark:text-slate-100">{title}</h4>
            {description && (
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-sm">{description}</p>
            )}
            {action && <div className="mt-5">{action}</div>}
        </div>
    );
}

const STAT_ACCENTS = {
    cyan: 'bg-cyan-50 dark:bg-cyan-950/50 text-cyan-700 dark:text-cyan-400',
    emerald: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400',
    amber: 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400',
    slate: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300',
    red: 'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-400',
};

export function StatCard({ icon, label, value, unit, subtext, accent = 'cyan', loading = false, featured = false }) {
    if (featured) {
        return (
            <div className="rounded-2xl bg-gradient-to-br from-cyan-800 to-cyan-950 dark:from-cyan-900 dark:to-slate-900 text-white p-6 shadow-md border border-cyan-700/40 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-3 mb-4">
                    <span className="text-xs font-semibold text-cyan-100/80">{label}</span>
                    <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-cyan-200">
                        <span className="material-symbols-outlined text-xl" aria-hidden="true">{icon}</span>
                    </div>
                </div>
                {loading ? (
                    <div className="h-9 w-28 rounded-lg bg-white/15 animate-pulse" />
                ) : (
                    <div className="flex items-baseline gap-2">
                        <span className="text-3xl font-extrabold tracking-tight tabular-nums">{value}</span>
                        {unit && <span className="text-xs font-semibold text-cyan-200/80">{unit}</span>}
                    </div>
                )}
                {subtext && <p className="text-xs text-cyan-100/70 mt-3">{subtext}</p>}
            </div>
        );
    }

    return (
        <Card className="p-6 hover:border-cyan-300/70 dark:hover:border-cyan-800/70 transition-colors flex flex-col justify-between">
            <div className="flex items-center justify-between gap-3 mb-4">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{label}</span>
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${STAT_ACCENTS[accent] || STAT_ACCENTS.cyan}`}>
                    <span className="material-symbols-outlined text-xl" aria-hidden="true">{icon}</span>
                </div>
            </div>
            {loading ? (
                <Skeleton className="h-9 w-24" />
            ) : (
                <div className="flex items-baseline gap-1.5">
                    <span className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight tabular-nums">{value}</span>
                    {unit && <span className="text-xs font-semibold text-slate-400 dark:text-slate-500">{unit}</span>}
                </div>
            )}
            {subtext && <p className="text-xs text-slate-500 dark:text-slate-400 mt-3">{subtext}</p>}
        </Card>
    );
}
