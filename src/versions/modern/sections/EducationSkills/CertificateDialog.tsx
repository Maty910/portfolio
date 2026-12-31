import { useEffect, useRef } from "react";
import styles from "./CertificateDialog.module.css";

export interface CertificateView {
  /** Name of the certificate (also its alt text). */
  readonly name: string;
  readonly image: string;
  /** Institution, shown as the caption. */
  readonly caption: string;
}

export interface CertificateDialogProps {
  readonly certificate: CertificateView | null;
  readonly closeLabel: string;
  readonly onClose: () => void;
}

/**
 * Lightbox on the native modal `<dialog>`: the browser traps focus inside, makes the page inert,
 * closes on Esc and restores focus. The image is only rendered while it is open, so nothing is
 * fetched until someone asks for it.
 */
export function CertificateDialog({ certificate, closeLabel, onClose }: CertificateDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (certificate && !dialog.open) dialog.showModal();
    if (!certificate && dialog.open) dialog.close();
  }, [certificate]);

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-label={certificate?.name}
      onClose={onClose}
      onClick={(event) => {
        // A click on the empty area around the certificate (the dialog itself or its stage).
        if (event.target === event.currentTarget || event.target === event.currentTarget.firstChild)
          ref.current?.close();
      }}
    >
      {certificate ? (
        <div className={styles.stage}>
          <figure className={styles.figure}>
            <div className={styles.paper}>
              <img
                className={styles.image}
                src={encodeURI(certificate.image)}
                alt={certificate.name}
                decoding="async"
                fetchPriority="high"
              />
            </div>
            <figcaption className={styles.caption}>
              <span className={styles.name}>{certificate.name}</span>
              <span className={styles.from}>{certificate.caption}</span>
            </figcaption>
          </figure>
          <button
            type="button"
            className={styles.close}
            aria-label={closeLabel}
            autoFocus
            onClick={() => ref.current?.close()}
          >
            <span className={styles.cross} aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </dialog>
  );
}
