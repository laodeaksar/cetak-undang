import * as stylex from '@stylexjs/stylex';
import { styles } from '@/styles/shared';
import { helpStyles } from '@/styles/help';
import { HELP_SECTIONS } from './helpContent';
import { Alert, LinkButton, PageHeader } from '@/components';

export function HelpPage() {
  return (
    <main {...stylex.props(styles.page)}>
      <PageHeader
        title="Bantuan CetakUndang"
        description="Panduan singkat membuat undangan cetak, mencetak label nama tamu yang presisi, dan menerbitkan undangan digital. Semua bisa dikerjakan tanpa login, kecuali langkah menerbitkan undangan digital."
      />

      {HELP_SECTIONS.map((section) => (
        <section
          key={section.id}
          aria-labelledby={`bantuan-${section.id}`}
          {...stylex.props(helpStyles.section)}
        >
          <h2 id={`bantuan-${section.id}`} {...stylex.props(helpStyles.sectionTitle)}>
            {section.title}
          </h2>
          <ol {...stylex.props(helpStyles.steps)}>
            {section.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {section.note ? <Alert variant="warning">{section.note}</Alert> : null}
        </section>
      ))}

      <p {...stylex.props(helpStyles.backRow)}>
        <LinkButton to="/" >
          Kembali ke Daftar Proyek
        </LinkButton>
      </p>
    </main>
  );
}
