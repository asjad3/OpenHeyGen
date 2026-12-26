/** Upload and place pictures as scene layers or backgrounds. */
import type { Asset, ImageElement } from '@openheygen/contracts';
import { isGeneratedAsset } from '@openheygen/studio-core';
import { Button, EmptyState, IconButton } from '@openheygen/ui-theme';
import { ImagePlus, Trash2, Upload } from 'lucide-react';
import { cleanPicture, PICTURE_TYPES } from '../../pages/common/photo.ts';
import { projectAssetIds } from '../../pages/common/projects.ts';
import { messageOf } from '../../pages/common/use-task.ts';
import { useApp, useAssetUrl, useCollection } from '../../services.tsx';
import { FileButton, Section } from '../controls.tsx';
import { pictureBox, useEditor } from '../context.tsx';

export default function MediaPanel() {
  const { store, toast } = useApp();
  const { state, project, scene } = useEditor();
  const assets = useCollection('assets');
  const pictures = (assets ?? []).filter((a) => a.kind === 'image' && !isGeneratedAsset(a)).sort((a, b) => b.createdAt - a.createdAt);

  const upload = async (files: File[]) => {
    const added: Asset[] = [];
    for (const file of files) {
      const blob = await cleanPicture(file);
      added.push(await store.addAsset({ kind: 'image', name: file.name.replace(/\.[^.]+$/, '') || 'Picture', blob }));
    }
    if (added.length === 1) placeOnCanvas(added[0]!);
  };

  const placeOnCanvas = (asset: Asset) => {
    const box = pictureBox(project, asset);
    const element: ImageElement = { id: crypto.randomUUID(), type: 'image', name: asset.name || 'Picture', assetId: asset.id, ...box, from: 0, to: 1 };
    state.addElements(scene.id, [element]);
  };

  const setAsBackground = (asset: Asset) => {
    state.updateScene(scene.id, { background: { kind: 'image', assetId: asset.id } });
  };

  const remove = async (asset: Asset) => {
    try {
      const [projects, avatars, kits] = await Promise.all([store.projects.list(), store.avatars.list(), store.brandKits.list()]);
      const inCurrent = projectAssetIds(project).includes(asset.id);
      const inSaved = projects.some((p) => p.id !== project.id && projectAssetIds(p).includes(asset.id))
        || avatars.some((a) => a.photoAssetId === asset.id)
        || kits.some((k) => k.logoAssetId === asset.id);
      if (inCurrent || inSaved) {
        toast('This picture is used by a project, avatar or brand kit. Remove it from there first.');
        return;
      }
      await store.assets.remove(asset.id);
      state.forgetPicture(asset.id);
    } catch (e) { toast(messageOf(e)); }
  };

  return <>
    <Section title="Upload">
      <FileButton accept={PICTURE_TYPES.join(',')} multiple icon={<Upload size={15} />} onFiles={upload}>Upload picture</FileButton>
      <p className="small muted">JPEG, PNG or WebP up to 20 MB. Camera and location metadata are stripped before saving.</p>
    </Section>

    <Section title="Library">
      {!pictures.length
        ? <EmptyState icon={<ImagePlus size={22} />} title="No pictures yet">Upload logos, screenshots or illustrations to place on your scenes.</EmptyState>
        : <ul className="ed-media-list">
            {pictures.map((a) => <MediaCard key={a.id} asset={a} onAdd={() => placeOnCanvas(a)} onBg={() => setAsBackground(a)} onDelete={() => void remove(a)} />)}
          </ul>}
    </Section>
  </>;
}

function MediaCard({ asset, onAdd, onBg, onDelete }: { asset: Asset; onAdd: () => void; onBg: () => void; onDelete: () => void }) {
  const url = useAssetUrl(asset.id);
  return <li className="ed-media-card">
    <div className="ed-media-pic">{url ? <img src={url} alt="" /> : null}</div>
    <span className="ed-media-title" title={asset.name}>{asset.name}</span>
    <div className="ed-media-actions">
      <Button onClick={onAdd} title="Add as a movable layer">Add</Button>
      <Button onClick={onBg} title="Use as the scene background">Bg</Button>
      <IconButton label={`Delete ${asset.name}`} onClick={onDelete}><Trash2 size={14} /></IconButton>
    </div>
  </li>;
}
