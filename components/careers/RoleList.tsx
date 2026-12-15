"use client";
import Link from "@/components/SmartLink";
import { useState } from "react";
import { ArrowRight, MapPin } from "@/components/Icons";

export type RoleSummary = { id: string; title: string; team: string; location: string; mode: string; employment: string; experience: string; summary: string };

/** Open roles with team filters. Each row opens the role's page. */
export function RoleList({ jobs }: { jobs: RoleSummary[] }) {
  const teams = [...new Set(jobs.map((j) => j.team))].sort();
  const [team, setTeam] = useState<string | null>(null);
  const shown = team ? jobs.filter((j) => j.team === team) : jobs;

  return (
    <>
      {teams.length > 1 && (
        <div className="chips" role="group" aria-label="Filter roles by team">
          <button type="button" className="chip" aria-pressed={team === null} onClick={() => setTeam(null)}>All teams <span className="chip-n">{jobs.length}</span></button>
          {teams.map((t) => (
            <button type="button" key={t} className="chip" aria-pressed={team === t} onClick={() => setTeam(t)}>
              {t} <span className="chip-n">{jobs.filter((j) => j.team === t).length}</span>
            </button>
          ))}
        </div>
      )}
      <ul className="role-list card">
        {shown.map((j) => (
          <li key={j.id}>
            <Link className="role-row" href={`/careers/${j.id}`}>
              <div className="role-main">
                <div className="role-title"><h3>{j.title}</h3><span className="role-team">{j.team}</span></div>
                <p className="role-meta"><span><MapPin /> {j.location}</span><span>{j.mode}</span><span>{j.employment}</span><span>{j.experience}</span></p>
                <p className="body">{j.summary}</p>
              </div>
              <span className="link-arrow">View role <ArrowRight /></span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
