import { CKEditor } from '@ckeditor/ckeditor5-react';
import {
  ClassicEditor,
  Bold,
  Essentials,
  Italic,
  Mention,
  Paragraph,
  Undo,
} from 'ckeditor5';

import 'ckeditor5/ckeditor5.css';

type NotificationHTMLEditorProps = {
  initialData: string;
  onChange: (data: string) => void;
};

export default function NotificationHTMLEditor({
  initialData,
  onChange,
}: NotificationHTMLEditorProps) {
  return (
    <CKEditor
      editor={ClassicEditor}
      config={{
        toolbar: {
          items: ['undo', 'redo', '|', 'bold', 'italic', 'paragraph'],
        },
        plugins: [Bold, Essentials, Italic, Paragraph, Undo],
        initialData: initialData,
      }}
      data={initialData}
      onChange={(event, editor) => {
        const data = editor.getData();
        onChange(data);
      }}
    />
  );
}
