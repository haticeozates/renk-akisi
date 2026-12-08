import { useState } from 'react';
import { Pencil } from 'lucide-react';
import ModalShell from './ModalShell';

interface NameEditorModalProps {
  initialName: string;
  onSave: (draft: string) => void;
  onClose: () => void;
}

const NameEditorModal = ({ initialName, onSave, onClose }: NameEditorModalProps) => {
  const [draft, setDraft] = useState(initialName);
  return (
    <ModalShell className="name-card" title="Oyuncu Adı" icon={<Pencil size={26} />} onClose={onClose}>
      <p>Kişisel rekorlarında görünecek adını düzenle.</p>
      <input
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        maxLength={18}
        data-autofocus
        aria-label="Oyuncu adı"
      />
      <button type="button" className="button-primary" onClick={() => onSave(draft)}>Kaydet</button>
    </ModalShell>
  );
};

export default NameEditorModal;
