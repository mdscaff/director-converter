import { CastMemberType, castMemberTypeName } from '../types/common.ts';
import type { CastMember, BitmapCastMember, TextCastMember, SoundCastMember, ShapeCastMember, ScriptCastMember } from '../types/cast.ts';

/** Normalize script text for display: classic Mac \r and Windows \r\n become \n so newlines render correctly. */
function formatScriptText(raw: string): string {
  return raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trimEnd();
}

interface InspectorProps {
  member: CastMember | null;
}

export function Inspector({ member }: InspectorProps) {
  if (!member) {
    return (
      <div class="inspector">
        <div class="inspector-header">Inspector</div>
        <div class="inspector-empty">Select a cast member</div>
      </div>
    );
  }

  return (
    <div class="inspector">
      <div class="inspector-header">Inspector</div>
      <div class="inspector-content">
        <PropertyRow label="Index" value={String(member.index)} />
        <PropertyRow label="Name" value={member.name || '(unnamed)'} />
        <PropertyRow label="Type" value={castMemberTypeName(member.type)} />

        {member.type === CastMemberType.Bitmap && <BitmapProperties member={member as BitmapCastMember} />}
        {member.type === CastMemberType.Text && <TextProperties member={member as TextCastMember} />}
        {member.type === CastMemberType.Sound && <SoundProperties member={member as SoundCastMember} />}
        {member.type === CastMemberType.Shape && <ShapeProperties member={member as ShapeCastMember} />}
        {member.type === CastMemberType.Script && <ScriptProperties member={member as ScriptCastMember} />}

        {member.scriptText && (
          <div class="inspector-section">
            <div class="inspector-section-title">Script</div>
            <pre class="inspector-script">{formatScriptText(member.scriptText)}</pre>
          </div>
        )}
      </div>
    </div>
  );
}

function BitmapProperties({ member }: { member: BitmapCastMember }) {
  const w = member.initialRect.right - member.initialRect.left;
  const h = member.initialRect.bottom - member.initialRect.top;
  return (
    <>
      <PropertyRow label="Size" value={`${w} x ${h}`} />
      <PropertyRow label="Depth" value={`${member.bitsPerPixel} bpp`} />
      <PropertyRow label="Reg Point" value={`${member.regPoint.x}, ${member.regPoint.y}`} />
      <PropertyRow label="Pitch" value={String(member.pitch)} />
    </>
  );
}

function TextProperties({ member }: { member: TextCastMember }) {
  return (
    <>
      <PropertyRow label="Alignment" value={String(member.alignment)} />
      <div class="inspector-section">
        <div class="inspector-section-title">Content</div>
        <div class="inspector-text-preview">{member.text.substring(0, 200)}</div>
      </div>
    </>
  );
}

function SoundProperties({ member }: { member: SoundCastMember }) {
  return (
    <>
      <PropertyRow label="Sample Rate" value={`${member.sampleRate} Hz`} />
      <PropertyRow label="Bit Depth" value={String(member.bitDepth)} />
      <PropertyRow label="Channels" value={String(member.channels)} />
      <PropertyRow label="Has Audio" value={member.audioBuffer ? 'Yes' : 'No'} />
    </>
  );
}

function ShapeProperties({ member }: { member: ShapeCastMember }) {
  const shapeNames = ['', 'Rectangle', 'Rounded Rect', 'Oval', 'Line'];
  return (
    <>
      <PropertyRow label="Shape" value={shapeNames[member.shapeType] ?? 'Unknown'} />
      <PropertyRow label="Line Size" value={String(member.lineSize)} />
      <PropertyRow label="Filled" value={member.filled ? 'Yes' : 'No'} />
    </>
  );
}

function ScriptProperties({ member }: { member: ScriptCastMember }) {
  const scriptTypes = ['', 'Score', 'Cast', 'Movie', 'Behavior', '', '', 'Parent'];
  return (
    <>
      <PropertyRow label="Script Type" value={scriptTypes[member.scriptType] ?? 'Unknown'} />
    </>
  );
}

function PropertyRow({ label, value }: { label: string; value: string }) {
  return (
    <div class="inspector-row">
      <span class="inspector-label">{label}</span>
      <span class="inspector-value">{value}</span>
    </div>
  );
}
