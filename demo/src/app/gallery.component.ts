import { AfterViewInit, CUSTOM_ELEMENTS_SCHEMA, Component, ElementRef, effect, inject, input } from '@angular/core';
import {
  MotionDialog, applyMotionScheme, motionBurst, motionLean, motionNavigate, motionPagerDepth, motionRadiate, motionShake, motionSplash, motionStretch, showMotionSnackbar,
  type MotionPageTransition,
} from '../../../src/index.js';

/** Every component of the library, live. */
@Component({
  selector: 'motion-gallery',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './gallery.component.html',
  styleUrl: './gallery.component.scss',
})
export class GalleryComponent implements AfterViewInit {
  readonly dark = input(true);
  readonly transitions: MotionPageTransition[] = ['expand', 'unfold', 'reveal', 'dive', 'focus', 'rise', 'zoom', 'fade-through', 'finish'];
  readonly shapes = ['cookie9', 'clover4', 'sunny', 'gem', 'heart', 'flower', 'ghostish', 'puffy'];
  inside = false;
  minutes = 12;
  working = '';
  private readonly root = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private seed = '';
  private palette = 'vibrant';
  private stop: (() => void) | null = null;

  constructor() { effect(() => { this.dark(); this.recolor({}); }); }
  ngAfterViewInit() {
    const find = (id: string) => this.root.querySelector<HTMLElement>(`#${id}`)!;
    motionLean(find('lean'));
    motionStretch(find('stretch'));
    motionPagerDepth(find('pager'));
  }
  recolor(change: { seed?: string; palette?: string }) {
    this.seed = change.seed ?? this.seed;
    this.palette = change.palette ?? this.palette;
    const [light, dark] = /light-dark\((.+?), (.+?)\)/.exec(this.seed)?.slice(1) ?? [];
    if (light) void applyMotionScheme({ seed: { light, dark }, palette: this.palette as never, mode: this.dark() ? 'dark' : 'light' });
  }
  async ask(event: Event) {
    const answer = await MotionDialog.ask({ icon: 'delete', headline: 'Delete this route?', text: 'It goes away on every device.', confirmText: 'Delete', dismissText: 'Cancel', destructive: true, from: event.currentTarget as Element });
    if (answer === 'confirm') void showMotionSnackbar('Route deleted', { action: 'Undo' });
  }
  pay() {
    if (this.working) { this.working = ''; return; }
    this.working = 'working';
    setTimeout(() => { this.working = 'done'; }, 1800);
  }
  next() { this.minutes = this.minutes > 1 ? this.minutes - 1 : 12; }
  clock() { return `08:${String(60 - this.minutes).padStart(2, '0')}`; }
  burst(event: Event) { motionBurst(event.currentTarget as Element); }
  splash(event: Event) { motionSplash(event.currentTarget as Element); }
  shake(event: Event) { motionShake(event.currentTarget as Element); }
  radiate(event: Event) {
    if (this.stop) { this.stop(); this.stop = null; } else this.stop = motionRadiate(event.currentTarget as Element);
  }
  go(transition: MotionPageTransition, from: Element | null = null) {
    const stage = this.root.querySelector<HTMLElement>('#stage')!, back = this.inside;
    const list = stage.querySelector<HTMLElement>('.list')!, page = stage.querySelector<HTMLElement>('.page')!;
    const card = from ?? stage.querySelector('.list .card:nth-child(2)');
    void motionNavigate(() => { this.inside = !back; list.hidden = !back; page.hidden = back; }, { transition: transition, from: back ? () => card : card, landing: () => stage.querySelector('.hero-card'), back, within: stage });
    this.last = transition;
  }
  last: MotionPageTransition = 'expand';
  refresh(event: Event) { (event as CustomEvent).detail.waitUntil(new Promise(done => setTimeout(done, 1200))); }
}
