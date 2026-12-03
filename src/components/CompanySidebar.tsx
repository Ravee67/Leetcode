import React, { useMemo, useState } from 'react';
import { Building2, RefreshCw, Search, X } from 'lucide-react';
import type { CompanyEntry } from '../types';

interface CompanySidebarProps {
  companies: CompanyEntry[];
  selectedCompany: string | null;
  onSelectCompany: (companyName: string) => void;
  loading: boolean;
  onRefreshRepo: () => void;
  refreshing: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const POPULAR_ORDER = [
  'Google',
  'Amazon',
  'Meta',
  'Microsoft',
  'Apple',
  'Netflix',
  'Uber',
  'Bloomberg',
  'Adobe',
  'Oracle',
  'LinkedIn',
  'Salesforce',
  'TikTok',
  'ByteDance',
  'Nvidia',
  'Stripe',
  'Airbnb',
];

export const CompanySidebar: React.FC<CompanySidebarProps> = ({
  companies,
  selectedCompany,
  onSelectCompany,
  loading,
  onRefreshRepo,
  refreshing,
  mobileOpen,
  onCloseMobile,
}) => {
  const [query, setQuery] = useState('');

  const { popularCompanies, filteredCompanies } = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q) {
      return {
        popularCompanies: [] as CompanyEntry[],
        filteredCompanies: companies.filter((c) => c.name.toLowerCase().includes(q)),
      };
    }

    const popular = companies
      .filter((c) => c.isPopular)
      .sort((a, b) => {
        const idxA = POPULAR_ORDER.indexOf(a.name);
        const idxB = POPULAR_ORDER.indexOf(b.name);
        if (idxA !== -1 && idxB !== -1) return idxA - idxB;
        if (idxA !== -1) return -1;
        if (idxB !== -1) return 1;
        return a.name.localeCompare(b.name);
      });

    return {
      popularCompanies: popular,
      filteredCompanies: companies,
    };
  }, [companies, query]);

  const handleSelect = (name: string) => {
    onSelectCompany(name);
    onCloseMobile();
  };

  const renderCompanyButton = (company: CompanyEntry) => {
    const isActive = selectedCompany === company.name;
    return (
      <button
        key={company.name}
        type="button"
        onClick={() => handleSelect(company.name)}
        className={`group flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
          isActive
            ? 'bg-[#FFA116]/12 font-semibold text-[#B7791F] dark:bg-[#FFA116]/15 dark:text-[#FFA116]'
            : 'text-neutral-700 hover:bg-neutral-100 hover:text-neutral-950 dark:text-neutral-300 dark:hover:bg-[#323232] dark:hover:text-[#EFF1F6]'
        }`}
      >
        <span className="truncate">{company.name}</span>
        <span
          className={`shrink-0 font-mono text-xs tabular-nums ${
            isActive
              ? 'text-[#B7791F] dark:text-[#FFA116]'
              : 'text-neutral-400 group-hover:text-neutral-600 dark:text-neutral-500 dark:group-hover:text-neutral-300'
          }`}
          title={`${company.timeframes.length} timeframe lists`}
        >
          {company.timeframes.length}
        </span>
      </button>
    );
  };

  const sidebarContent = (
    <div className="flex h-full flex-col border-r border-neutral-200 bg-white dark:border-[#343434] dark:bg-[#222222]">
      {/* Sidebar Header */}
      <div className="flex items-center justify-between gap-2 border-b border-neutral-200 px-4 py-3 dark:border-[#343434]">
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-neutral-500 dark:text-neutral-400" />
          <span className="text-sm font-semibold text-neutral-900 dark:text-[#EFF1F6]">
            Companies
          </span>
          {!loading && companies.length > 0 && (
            <span className="font-mono text-xs tabular-nums text-neutral-400 dark:text-neutral-500">
              {companies.length}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onRefreshRepo}
            disabled={refreshing || loading}
            title="Refresh company directory from GitHub"
            aria-label="Refresh company directory from GitHub"
            className="rounded-md p-1.5 text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 disabled:opacity-50 dark:text-neutral-400 dark:hover:bg-[#323232] dark:hover:text-[#EFF1F6]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close company explorer"
            className="rounded-md p-1.5 text-neutral-500 hover:bg-neutral-100 lg:hidden dark:text-neutral-400 dark:hover:bg-[#323232]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Search Box */}
      <div className="border-b border-neutral-200 p-3 dark:border-[#343434]">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search companies..."
            aria-label="Search companies"
            className="w-full rounded-lg border border-neutral-200 bg-neutral-50 py-2 pr-8 pl-9 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-[#FFA116] focus:bg-white focus:outline-none dark:border-[#3A3A3A] dark:bg-[#1A1A1A] dark:text-[#EFF1F6] dark:placeholder:text-neutral-500 dark:focus:border-[#FFA116]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear company search"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Company List */}
      <div className="flex-1 overflow-y-auto px-2.5 py-3">
        {loading ? (
          <div className="space-y-1.5 px-1">
            {Array.from({ length: 14 }).map((_, i) => (
              <div
                key={i}
                className="flex h-9 items-center justify-between rounded-lg bg-neutral-100 px-3 dark:bg-[#2C2C2C]"
              >
                <div
                  className="h-3.5 animate-pulse rounded bg-neutral-200 dark:bg-[#3A3A3A]"
                  style={{ width: `${52 + ((i * 19) % 35)}%` }}
                />
                <div className="h-3 w-4 animate-pulse rounded bg-neutral-200 dark:bg-[#3A3A3A]" />
              </div>
            ))}
          </div>
        ) : filteredCompanies.length === 0 ? (
          <div className="px-3 py-8 text-center text-sm text-neutral-500 dark:text-neutral-400">
            No companies match "{query}"
          </div>
        ) : (
          <div className="space-y-4">
            {popularCompanies.length > 0 && (
              <div>
                <div className="mb-1.5 px-3 text-xs font-medium text-neutral-400 dark:text-neutral-500">
                  Popular
                </div>
                <div className="space-y-0.5">{popularCompanies.map(renderCompanyButton)}</div>
              </div>
            )}

            <div>
              <div className="mb-1.5 flex items-center justify-between px-3 text-xs font-medium text-neutral-400 dark:text-neutral-500">
                <span>{query ? 'Search Results' : 'All Companies (A–Z)'}</span>
                <span className="font-mono tabular-nums">{filteredCompanies.length}</span>
              </div>
              <div className="space-y-0.5">{filteredCompanies.map(renderCompanyButton)}</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden w-[272px] shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile / Tablet slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-[280px] max-w-[85vw] shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
};
