import { useMemo, useRef, type CSSProperties } from "react";
import { useLanguage } from "../../../../features/i18n";
import { SectionHeading } from "../../design-system/primitives";
import {
  CLAIMS_GAP,
  howAnchors,
  howIsList,
  howIsVertical,
  howIWorkLayout,
  howListLayout,
  howStageOpacity,
  howTitleSize,
  howVerticalAnchors,
  type HowVerticalAnchors,
  LANE_LABEL_GAP,
} from "../../engine/layouts";
import { useFrame, useThreadSection } from "../../engine/hooks";
import { progressOf } from "../../engine/scene";
import { useViewport } from "../../engine/viewport";
import { strings } from "../../i18n";
import { BUILD_BRANCH, getCommitCount } from "../../lib/buildInfo";
import { nearestBeat } from "./captions";
import { HEIMDALL, LANES, MERGE, ODIN, SAGA, THOR } from "./data";
import styles from "./HowIWork.module.css";

type Place =
  | "above"
  | "below"
  | "belowCenter"
  | "aboveEnd"
  | "right"
  | "center"
  | "leftTop"
  | "along";

interface NodeStyle extends CSSProperties {
  "--at": number;
}

const nodeStyle = (x: number, y: number, at: number, maxWidth?: number): NodeStyle => ({
  left: x,
  top: y,
  "--at": at,
  ...(maxWidth === undefined ? {} : { maxWidth }),
});

export function HowIWork() {
  const { lang } = useLanguage();
  const t = strings[lang];
  const vp = useViewport();
  const a = useMemo(() => howAnchors(vp), [vp]);
  const stageRef = useRef<HTMLDivElement>(null);
  const list = howIsList(vp);
  const sectionRef = useThreadSection({
    id: "how",
    layout: list ? howListLayout : howIWorkLayout,
    progress: "pinned",
  });
  const commits = getCommitCount();
  const g = a.g;
  const compact = g.compact;

  // One CSS variable drives every label: the scrub progress of this section.
  useFrame((frame) => {
    const stage = stageRef.current;
    if (!stage) return;
    const index = frame.sections.findIndex((s) => s.id === "how");
    stage.style.setProperty("--t", progressOf(frame.scene, index).toFixed(4));
    const m = frame.metrics[index];
    // Native scroll, not the smoothed one: the HTML moves with the page.
    stage.style.opacity =
      list || !m
        ? ""
        : howStageOpacity(window.scrollY, m.top, m.height, frame.viewport.h).toFixed(3);
  });

  const hw = g.hwLane;
  const vertical = howIsVertical(vp) ? howVerticalAnchors(vp) : null;
  const stageStyle = {
    "--title-size": `${vertical ? vertical.g.titleSize : howTitleSize(vp.w, vp.h)}px`,
  } as CSSProperties;

  if (list)
    return (
      <section id="how" ref={sectionRef} className={styles.list} aria-labelledby="how-title">
        <div ref={stageRef} className={styles.listStage}>
          <SectionHeading id="how-title">{t.how.title}</SectionHeading>
          <p className={styles.listLead}>{t.how.lead}</p>
          <ListSteps lang={lang} commits={commits} />
        </div>
      </section>
    );

  return (
    <section id="how" ref={sectionRef} className={styles.how} aria-labelledby="how-title">
      <div
        ref={stageRef}
        className={styles.stage}
        style={stageStyle}
        data-vertical={vertical ? "" : undefined}
      >
        <header className={styles.head}>
          <SectionHeading id="how-title" className={styles.title}>
            {t.how.title}
          </SectionHeading>
          {vertical && !vertical.g.lead ? null : <p className={styles.lead}>{t.how.lead}</p>}
        </header>

        {vertical ? (
          <VerticalDiagram a={vertical} lang={lang} />
        ) : (
          <>
            <ol className={styles.nodes} aria-label={t.how.stepsLabel}>
              <Node
                kind="odin"
                place="below"
                style={nodeStyle(a.odin.x, a.odin.y + hw + 12, a.odin.t, g.odinW)}
                title="Odin"
                verb={compact ? undefined : ODIN[lang].verb}
                duty={ODIN[lang].duty}
                showDuty={g.odinDuty}
              />

              {LANES.map((lane, k) => (
                <Node
                  key={lane.id}
                  kind="lane"
                  place="above"
                  style={nodeStyle(a.lanes[k].x, a.lanes[k].y - hw - LANE_LABEL_GAP, a.lanes[k].t)}
                  title={lane.branch}
                  mono
                  tag={g.laneDuty ? "Thor" : undefined}
                  duty={lane.text[lang].duty}
                  showDuty={g.laneDuty}
                />
              ))}

              {compact ? null : (
                <Node
                  kind="claims"
                  place="belowCenter"
                  style={nodeStyle(a.claims.x, a.claims.yBottom + (CLAIMS_GAP - 6), 0.44)}
                  title={t.how.claimsTitle}
                  verb="Claims"
                  duty={t.how.claimsDuty}
                />
              )}

              <Node
                kind="gate"
                place="below"
                style={nodeStyle(a.heimdall.x, a.heimdall.y, a.heimdall.t, g.colW)}
                title="Heimdall"
                verb={compact ? undefined : HEIMDALL[lang].verb}
                duty={HEIMDALL[lang].duty}
                showDuty={!g.lite}
              />

              <Node
                kind="merge"
                place="above"
                style={nodeStyle(a.merge.x, a.merge.y, a.merge.t, g.colW)}
                title={BUILD_BRANCH}
                mono
                verb={MERGE[lang].verb}
                duty={MERGE[lang].duty}
              >
                {g.lite ? null : (
                  <ul className={styles.stats}>
                    {commits !== null ? <li>{t.how.commits(commits)}</li> : null}
                    <li>{t.how.worktrees}</li>
                    <li>{t.how.filePerCommit}</li>
                  </ul>
                )}
              </Node>

              <Node
                kind="saga"
                place={compact ? "aboveEnd" : "below"}
                style={nodeStyle(a.saga.x, a.saga.y, a.saga.t, g.colW)}
                title="Saga"
                verb={compact ? undefined : SAGA[lang].verb}
                duty={SAGA[lang].duty}
                showDuty={!g.lite}
              />
            </ol>

            <div
              className={styles.band}
              style={{
                left: a.claims.x,
                top: a.claims.yTop,
                height: a.claims.yBottom - a.claims.yTop,
              }}
              aria-hidden="true"
            />
            <div
              className={styles.gateMark}
              style={{ left: a.gate.x, top: a.gate.y }}
              aria-hidden="true"
            />
          </>
        )}

        {vertical ? (
          <Captions lang={lang} top={vertical.g.captionTop} height={vertical.g.captionH} />
        ) : compact ? (
          <Captions lang={lang} />
        ) : null}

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
  /** Small lavender role tag next to a mono title (e.g. "Thor"). */
  readonly tag?: string;
  readonly duty: string;
  /** False drops the duty line when there is no room for it. Default true. */
  readonly showDuty?: boolean;
  readonly children?: React.ReactNode;
}

function Node({
  kind,
  place,
  style,
  title,
  mono,
  verb,
  tag,
  duty,
  showDuty = true,
  children,
}: NodeProps) {
  return (
    <li className={styles.node} data-kind={kind} data-place={place} style={style}>
      <p className={mono ? styles.nodeMono : styles.nodeName}>
        {title}
        {tag ? <span className={styles.nodeTag}>{tag}</span> : null}
      </p>
      {verb ? <p className={styles.nodeVerb}>{verb}</p> : null}
      {showDuty ? <p className={styles.nodeDuty}>{duty}</p> : null}
      {children}
    </li>
  );
}

function ListSteps({
  lang,
  commits,
}: {
  readonly lang: "es" | "en";
  readonly commits: number | null;
}) {
  const t = strings[lang];
  const steps = [
    { id: "odin", title: "Odin", ...ODIN[lang] },
    { id: "thor", title: "Thor × 5", ...THOR[lang] },
    { id: "hemogram", title: t.how.claimsTitle, verb: "Claims", duty: t.how.claimsDuty },
    { id: "heimdall", title: "Heimdall", ...HEIMDALL[lang] },
    { id: "merge", title: BUILD_BRANCH, ...MERGE[lang] },
    { id: "saga", title: "Saga", ...SAGA[lang] },
  ];
  return (
    <ol className={styles.steps} aria-label={t.how.stepsLabel}>
      {steps.map((s) => (
        <li key={s.id} data-kind={s.id}>
          <p className={s.id === "merge" ? styles.nodeMono : styles.nodeName}>{s.title}</p>
          <p className={styles.nodeVerb}>{s.verb}</p>
          <p className={styles.nodeDuty}>{s.duty}</p>
          {s.id === "thor" ? (
            <ul className={styles.stats}>
              {LANES.map((lane) => (
                <li key={lane.id}>
                  {lane.branch}: {lane.text[lang].duty}
                </li>
              ))}
            </ul>
          ) : null}
          {s.id === "merge" ? (
            <ul className={styles.stats}>
              {commits !== null ? <li>{t.how.commits(commits)}</li> : null}
              <li>{t.how.worktrees}</li>
              <li>{t.how.filePerCommit}</li>
            </ul>
          ) : null}
        </li>
      ))}
    </ol>
  );
}

interface CaptionSpec {
  readonly id: string;
  readonly title: string;
  readonly verb: string;
  readonly duty: string;
  /** Scrub time at which this beat starts; it lasts until the next one does. */
  readonly from: number;
}

function VerticalDiagram({
  a,
  lang,
}: {
  readonly a: HowVerticalAnchors;
  readonly lang: "es" | "en";
}) {
  const t = strings[lang];
  const { claims, g } = a;
  return (
    <>
      {/* The hairline goes first so every label is painted over it. */}
      <div
        className={styles.band}
        style={{ left: claims.left, top: claims.y, width: claims.right - claims.left }}
        aria-hidden="true"
      />

      <ol className={styles.nodes} aria-label={t.how.stepsLabel}>
        <Node
          kind="odin"
          place="right"
          style={nodeStyle(a.odin.x, a.odin.y, a.odin.t)}
          title="Odin"
          duty={ODIN[lang].duty}
          showDuty={false}
        />
        {LANES.map((lane, k) => (
          <Node
            key={lane.id}
            kind="lane"
            place="along"
            style={nodeStyle(a.lanes[k].x, a.lanes[k].y, a.lanes[k].t)}
            title={lane.branch.replace("p27/", "")}
            mono
            duty={lane.text[lang].duty}
            showDuty={false}
          />
        ))}
        <Node
          kind="claims"
          place="center"
          style={nodeStyle(claims.x, claims.y, claims.t)}
          title={t.how.claimsTitle}
          verb="Claims"
          duty={t.how.claimsDuty}
          showDuty={false}
        />
        <Node
          kind="gate"
          place="right"
          style={nodeStyle(a.heimdall.x, a.heimdall.y, a.heimdall.t)}
          title="Heimdall"
          duty={HEIMDALL[lang].duty}
          showDuty={false}
        />
        <Node
          kind="merge"
          place="leftTop"
          style={nodeStyle(a.merge.x, a.merge.y, a.merge.t, g.cx - 22)}
          // Lets the branch name wrap after the slash on narrow phones.
          title={BUILD_BRANCH.replace("/", "/\u200b")}
          mono
          duty={MERGE[lang].duty}
          showDuty={false}
        />
        <Node
          kind="saga"
          place="right"
          style={nodeStyle(a.saga.x, a.saga.y, a.saga.t)}
          title="Saga"
          duty={SAGA[lang].duty}
          showDuty={false}
        />
      </ol>

      <div className={styles.gateMark} style={{ left: g.cx, top: g.gateY }} aria-hidden="true" />
    </>
  );
}

interface CaptionsProps {
  readonly lang: "es" | "en";
  /** Slot reserved by the vertical geometry; the stylesheet places it otherwise. */
  readonly top?: number;
  readonly height?: number;
}

function Captions({ lang, top, height }: CaptionsProps) {
  const caps: CaptionSpec[] = [
    { id: "odin", title: "Odin", ...ODIN[lang], from: 0 },
    { id: "thor", title: "Thor × 5", ...THOR[lang], from: 0.26 },
    {
      id: "hemogram",
      title: "Hemogram",
      verb: "Claims",
      duty: strings[lang].how.claimsDuty,
      from: 0.5,
    },
    { id: "heimdall", title: "Heimdall", ...HEIMDALL[lang], from: 0.66 },
    { id: "merge", title: "Saga", ...SAGA[lang], from: 0.82 },
  ];
  // Exactly one caption is always current (the nearest beat), so no scroll position is blank; the
  // stylesheet crossfades between them.
  const box = useRef<HTMLDivElement>(null);
  useFrame((frame) => {
    const index = frame.sections.findIndex((s) => s.id === "how");
    const current = nearestBeat(
      caps.map((c) => c.from),
      progressOf(frame.scene, index)
    );
    Array.from(box.current?.children ?? []).forEach((el, i) => {
      el.toggleAttribute("data-current", i === current);
    });
  });

  return (
    <div
      ref={box}
      className={styles.captions}
      style={top === undefined ? undefined : { top, height, bottom: "auto" }}
      aria-hidden="true"
    >
      {caps.map((c, i) => (
        <div key={c.id} className={styles.caption} data-current={i === 0 ? "" : undefined}>
          <p className={styles.nodeName}>{c.title}</p>
          <p className={styles.nodeVerb}>{c.verb}</p>
          <p className={styles.nodeDuty}>{c.duty}</p>
        </div>
      ))}
    </div>
  );
}
