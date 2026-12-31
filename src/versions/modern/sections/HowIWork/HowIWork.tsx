import { useMemo, useRef, type CSSProperties } from "react";
import { useLanguage } from "../../../../features/i18n";
import { SectionHeading } from "../../design-system/primitives";
import { howAnchors, howIWorkLayout } from "../../engine/layouts";
import { useFrame, useThreadSection } from "../../engine/hooks";
import { progressOf } from "../../engine/scene";
import { useViewport } from "../../engine/viewport";
import { strings } from "../../i18n";
import { BUILD_BRANCH, getCommitCount } from "../../lib/buildInfo";
import { HEIMDALL, LANES, MERGE, ODIN, SAGA, THOR } from "./data";
import styles from "./HowIWork.module.css";

type Place = "above" | "aboveEnd" | "belowCenter" | "belowEnd";

interface NodeStyle extends CSSProperties {
  "--at": number;
}

const nodeStyle = (x: number, y: number, at: number): NodeStyle => ({
  left: x,
  top: y,
  "--at": at,
});

export function HowIWork() {
  const { lang } = useLanguage();
  const t = strings[lang];
  const vp = useViewport();
  const a = useMemo(() => howAnchors(vp), [vp]);
  const stageRef = useRef<HTMLDivElement>(null);
  const sectionRef = useThreadSection({ id: "how", layout: howIWorkLayout, progress: "pinned" });
  const commits = getCommitCount();
  const compact = a.g.compact;

  // One CSS variable drives every label: the scrub progress of this section.
  useFrame((frame) => {
    const stage = stageRef.current;
    if (!stage) return;
    const index = frame.sections.findIndex((s) => s.id === "how");
    stage.style.setProperty("--t", progressOf(frame.scene, index).toFixed(4));
  });

  const hw = a.g.hwLane;

  return (
    <section id="how" ref={sectionRef} className={styles.how} aria-labelledby="how-title">
      <div ref={stageRef} className={styles.stage}>
        <header className={styles.head}>
          <SectionHeading id="how-title">{t.how.title}</SectionHeading>
          <p className={styles.lead}>{t.how.lead}</p>
        </header>

        <ol className={styles.nodes} aria-label={t.how.stepsLabel}>
          <Node
            kind="odin"
            place="above"
            style={nodeStyle(a.odin.x, a.odin.y - hw - 10, a.odin.t)}
            title="Odin"
            verb={ODIN[lang].verb}
            duty={ODIN[lang].duty}
          />

          {LANES.map((lane, k) => (
            <Node
              key={lane.id}
              kind="lane"
              place="above"
              style={nodeStyle(a.lanes[k].x, a.lanes[k].y - hw - 7, a.lanes[k].t)}
              title={lane.branch}
              mono
              verb={compact ? undefined : lane.text[lang].verb}
              duty={lane.text[lang].duty}
              role={compact ? undefined : "Thor"}
            />
          ))}

          {compact ? null : (
            <Node
              kind="claims"
              place="belowCenter"
              style={nodeStyle(a.claims.x, a.claims.yBottom, 0.44)}
              title={t.how.claimsTitle}
              verb={compact ? undefined : "Claims"}
              duty={t.how.claimsDuty}
            />
          )}

          <Node
            kind="gate"
            place="belowCenter"
            style={nodeStyle(a.gate.x, a.gate.y + (compact ? 46 : 30), a.gate.t + 0.02)}
            title="Heimdall"
            verb={HEIMDALL[lang].verb}
            duty={HEIMDALL[lang].duty}
          />

          <Node
            kind="merge"
            place="aboveEnd"
            style={nodeStyle(a.g.x1, a.merge.y - a.g.hwCable - 14, a.merge.t + 0.03)}
            title={BUILD_BRANCH}
            mono
            verb={MERGE[lang].verb}
            duty={MERGE[lang].duty}
          >
            <ul className={styles.stats}>
              {commits !== null ? <li>{t.how.commits(commits)}</li> : null}
              <li>{t.how.worktrees}</li>
              <li>{t.how.filePerCommit}</li>
            </ul>
          </Node>

          <Node
            kind="saga"
            place={compact ? "aboveEnd" : "belowEnd"}
            style={nodeStyle(
              a.saga.x,
              compact ? a.saga.y - a.g.hwCable - 10 : a.saga.y + 24,
              a.saga.t
            )}
            title="Saga"
            verb={SAGA[lang].verb}
            duty={SAGA[lang].duty}
          />
        </ol>

        <div
          className={styles.band}
          style={{ left: a.claims.x, top: a.claims.yTop, height: a.claims.yBottom - a.claims.yTop }}
          aria-hidden="true"
        />
        <div
          className={styles.gateMark}
          style={{ left: a.gate.x, top: a.gate.y }}
          aria-hidden="true"
        />

        {compact ? <Captions lang={lang} /> : null}

        <p className={styles.hint} aria-hidden="true">
          {t.how.scrollHint}
        </p>
      </div>
    </section>
  );
}

interface NodeProps {
  readonly kind: "odin" | "lane" | "claims" | "gate" | "merge" | "saga";
  readonly place: Place;
  readonly style: CSSProperties;
  readonly title: string;
  readonly mono?: boolean;
  readonly verb?: string;
  readonly role?: string;
  readonly duty: string;
  readonly children?: React.ReactNode;
}

function Node({ kind, place, style, title, mono, verb, role, duty, children }: NodeProps) {
  return (
    <li className={styles.node} data-kind={kind} data-place={place} style={style}>
      <p className={mono ? styles.nodeMono : styles.nodeName}>{title}</p>
      {verb ? (
        <p className={styles.nodeVerb}>
          {role ? `${role} · ` : ""}
          {verb}
        </p>
      ) : null}
      <p className={styles.nodeDuty}>{duty}</p>
      {children}
    </li>
  );
}

interface CaptionSpec {
  readonly id: string;
  readonly title: string;
  readonly verb: string;
  readonly duty: string;
  readonly from: number;
  readonly to: number;
}

function Captions({ lang }: { readonly lang: "es" | "en" }) {
  const caps: CaptionSpec[] = [
    { id: "odin", title: "Odin", ...ODIN[lang], from: 0, to: 0.26 },
    { id: "thor", title: "Thor × 5", ...THOR[lang], from: 0.26, to: 0.5 },
    {
      id: "hemogram",
      title: "Hemogram",
      verb: "Claims",
      duty: strings[lang].how.claimsDuty,
      from: 0.5,
      to: 0.66,
    },
    { id: "heimdall", title: "Heimdall", ...HEIMDALL[lang], from: 0.66, to: 0.82 },
    { id: "merge", title: "Saga", ...SAGA[lang], from: 0.82, to: 1.08 },
  ];
  return (
    <div className={styles.captions} aria-hidden="true">
      {caps.map((c) => (
        <div
          key={c.id}
          className={styles.caption}
          style={{ "--from": c.from, "--to": c.to } as CSSProperties}
        >
          <p className={styles.nodeName}>{c.title}</p>
          <p className={styles.nodeVerb}>{c.verb}</p>
          <p className={styles.nodeDuty}>{c.duty}</p>
        </div>
      ))}
    </div>
  );
}
