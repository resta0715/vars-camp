import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { InstructorAvatar } from "@/components/instructors/instructor-avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  publicInstructorName,
  type InstructorPublicView,
} from "@/lib/instructor-profile-view";

type InstructorPublicCardProps = {
  instructor: InstructorPublicView;
  compact?: boolean;
};

export function InstructorPublicCard({
  instructor,
  compact = false,
}: InstructorPublicCardProps) {
  const location = instructor.salon_location || instructor.salon_name;
  const displayName = publicInstructorName(
    instructor.full_name,
    instructor.name_public
  );
  const summary =
    instructor.strengths ||
    instructor.training_topics ||
    instructor.work_description ||
    instructor.bio;

  const body = (
    <Card className={compact ? "" : "transition-shadow hover:shadow-md"}>
      <CardContent className="flex items-start gap-4 py-4">
        <InstructorAvatar
          name={displayName}
          src={instructor.avatar_url}
          className="h-14 w-14"
          fallbackClassName="text-lg"
        />
        <div className="min-w-0 flex-1">
          {displayName ? (
            <p className="font-semibold text-gray-900">{displayName}</p>
          ) : null}
          {location && (
            <p className={displayName ? "text-sm text-gray-500" : "font-semibold text-gray-900"}>
              {location}
            </p>
          )}
          {instructor.industries.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {instructor.industries.slice(0, 4).map((ind) => (
                <Badge key={ind} variant="secondary" className="text-[10px]">
                  {ind}
                </Badge>
              ))}
            </div>
          )}
          {summary && (
            <p className="mt-2 whitespace-pre-wrap text-sm text-gray-600 line-clamp-4">
              {summary}
            </p>
          )}
          {instructor.is_public && (
            <p className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-brand-600">
              プロフィールを見る
              <ExternalLink className="h-3 w-3" />
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );

  if (instructor.is_public) {
    return <Link href={`/instructors/${instructor.id}`}>{body}</Link>;
  }

  return body;
}
