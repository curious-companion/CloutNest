export class RateLimiter {
    private lastRun = 0;
    constructor(private intervalMs: number) {}

    async wait () {
        const now = Date.now();
        const diff = now - this.lastRun;

        if (diff < this.intervalMs) {
            await new Promise(res => 
                setTimeout(res, this.intervalMs - diff)
            );
        }

        this.lastRun = Date.now();
    }
}