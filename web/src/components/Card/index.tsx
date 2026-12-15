import Link from "next/link";
import type { ReactNode } from "react";

export interface CardProps {
  title: string;
  children: ReactNode;
  href: string;
  external?: boolean;
}

export default function Card({
  title,
  children,
  href,
  external = true,
}: CardProps) {
  return (
    <Link
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noopener noreferrer" : undefined}
      className="block bg-white rounded-lg outline-1 outline outline-gray-200 p-6 hover:outline-blue-400 group/card cursor-pointer transition-colors"
    >
      <h2 className="text-xl font-bold mb-2 group-hover/card:text-blue-400">
        {title}
      </h2>
      <div className="text-gray-700 group-hover/card:text-blue-400">
        {children}
      </div>
    </Link>
  );
}
