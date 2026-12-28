import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

type InstructorAvatarProps = {
  name: string | null | undefined;
  src: string | null | undefined;
  className?: string;
  fallbackClassName?: string;
};

export function InstructorAvatar({
  name,
  src,
  className,
  fallbackClassName,
}: InstructorAvatarProps) {
  const initial = name?.trim().charAt(0) || "?";

  return (
    <Avatar className={cn("h-12 w-12 border border-gray-100", className)}>
      {src ? (
        <AvatarImage src={src} alt={name || "講師"} className="object-cover" />
      ) : null}
      <AvatarFallback
        className={cn(
          "bg-green-100 text-lg font-bold text-green-700",
          fallbackClassName
        )}
      >
        {initial}
      </AvatarFallback>
    </Avatar>
  );
}
