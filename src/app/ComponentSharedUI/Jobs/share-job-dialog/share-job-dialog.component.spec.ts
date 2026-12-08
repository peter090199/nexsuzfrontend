import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { NexsuzTestingModule } from 'src/testing/nexsuz-testing.module';
import { ShareJobDialogComponent, shareJobText } from './share-job-dialog.component';

describe('ShareJobDialogComponent', () => {
  const data = { title: 'Customer Service Representative (CSR)', company: 'ABC & Co', url: 'http://localhost:4200/jobs/csr-tr-000006' };

  function create() {
    TestBed.configureTestingModule({
      imports: [NexsuzTestingModule], schemas: [NO_ERRORS_SCHEMA], declarations: [ShareJobDialogComponent],
      providers: [{ provide: MAT_DIALOG_DATA, useValue: data }, { provide: MatDialogRef, useValue: { close: jasmine.createSpy('close') } }],
    });
    const fixture = TestBed.createComponent(ShareJobDialogComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('shows the full public link and the job', () => {
    const el = create().nativeElement as HTMLElement;
    expect((el.querySelector('#sj-link') as HTMLInputElement).value).toBe(data.url);
    expect(el.textContent).toContain(data.title);
    expect(el.textContent).toContain('ABC & Co');
  });

  it('uses the official share formats with the link encoded', () => {
    const c = create().componentInstance;
    const enc = encodeURIComponent(data.url);
    expect(c.facebookUrl).toBe(`https://www.facebook.com/sharer/sharer.php?u=${enc}`);
    expect(c.emailUrl).toContain('mailto:?subject=' + encodeURIComponent('Job Opportunity: ' + data.title + ' at ABC & Co'));
    expect(decodeURIComponent(c.emailUrl.split('&body=')[1])).toBe(`${shareJobText(data)}\n${data.url}`);
  });

  it('copies the link and says so', async () => {
    const fixture = create();
    const write = spyOn(navigator.clipboard, 'writeText').and.returnValue(Promise.resolve());
    await fixture.componentInstance.copy();
    fixture.detectChanges();
    expect(write).toHaveBeenCalledWith(data.url);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Link copied successfully');
  });

  it('when the browser blocks copying, selects the link and explains instead of failing', async () => {
    const fixture = create();
    spyOn(navigator.clipboard, 'writeText').and.returnValue(Promise.reject(new Error('NotAllowedError')));
    spyOn(document, 'execCommand').and.returnValue(false);
    await fixture.componentInstance.copy();
    fixture.detectChanges();
    expect(fixture.componentInstance.copyState).toBe('manual');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('press Ctrl+C');
  });

  it('desktop Messenger (no App ID): copies the link, opens Messenger and says to paste it', async () => {
    spyOn(window, 'matchMedia').and.returnValue({ matches: false } as MediaQueryList);   // desktop
    const fixture = create();
    const write = spyOn(navigator.clipboard, 'writeText').and.returnValue(Promise.resolve());
    const open = spyOn(window, 'open');
    expect(fixture.componentInstance.messengerUrl).toBeNull();

    await fixture.componentInstance.messengerWeb();
    fixture.detectChanges();

    expect(write).toHaveBeenCalledWith(data.url);
    expect(open).toHaveBeenCalledWith('https://www.messenger.com/', '_blank', 'noopener');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('paste it in your Messenger chat');
  });

  it('phones get the Messenger app link with the job link encoded', () => {
    spyOn(window, 'matchMedia').and.returnValue({ matches: true } as MediaQueryList);
    const c = create().componentInstance;
    expect(c.messengerHref).toBe(`fb-messenger://share/?link=${encodeURIComponent(data.url)}`);
  });

  it('closes', () => {
    const fixture = create();
    fixture.componentInstance.close();
    expect(TestBed.inject(MatDialogRef).close).toHaveBeenCalled();
  });
});
