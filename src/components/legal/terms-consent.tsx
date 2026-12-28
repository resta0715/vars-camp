import Link from "next/link";

export function TermsConsent({
  checked,
  onChange,
  href,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  href: string;
  label: string;
  description?: string;
  disabled?: boolean;
}) {
  return (
    <label className="flex items-start gap-3 rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm text-gray-800">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        disabled={disabled}
        className="mt-0.5 h-4 w-4 flex-shrink-0 rounded border-gray-300"
      />
      <span>
        <Link href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-600 hover:underline">
          {label}
        </Link>
        に同意する
        {description && <span className="mt-1 block text-xs text-gray-500">{description}</span>}
      </span>
    </label>
  );
}
