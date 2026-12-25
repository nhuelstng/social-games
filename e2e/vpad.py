"""A virtual Xbox pad through /dev/uinput: to the browser it is a real one. Linux only, needs root.
One is the limit: Chromium takes a second one made this way for the same device.

  sudo python3 e2e/vpad.py

Commands on stdin: "<button|axis> <value>", "gone", "back". It disappears when stdin closes."""
import fcntl
import glob
import os
import struct
import sys
import time

io = lambda d, n, size: (d << 30) | (size << 16) | (ord("U") << 8) | n
CREATE, DESTROY, SETUP, ABS, EVBIT, KEYBIT, ABSBIT = io(0, 1, 0), io(0, 2, 0), io(1, 3, 92), io(1, 4, 28), io(1, 100, 4), io(1, 101, 4), io(1, 103, 4)
KEYS = dict(a=304, b=305, bx=307, by=308, lb=310, rb=311, back=314, start=315, mode=316, ls=317, rs=318)
AXES = dict(x=(0, 32767), y=(1, 32767), lt=(2, 255), rx=(3, 32767), ry=(4, 32767), rt=(5, 255), hx=(16, 1), hy=(17, 1))


def plug():
    nodes = lambda: set(glob.glob("/dev/input/event*") + glob.glob("/dev/input/js*"))
    before, fd = nodes(), os.open("/dev/uinput", os.O_WRONLY | os.O_NONBLOCK)
    for e in (1, 3):
        fcntl.ioctl(fd, EVBIT, e)
    for k in KEYS.values():
        fcntl.ioctl(fd, KEYBIT, k)
    for code, top in AXES.values():
        fcntl.ioctl(fd, ABSBIT, code)
        fcntl.ioctl(fd, ABS, struct.pack("HHiiiiii", code, 0, 0, 0 if top == 255 else -top, top, 0, 0, 0))
    fcntl.ioctl(fd, SETUP, struct.pack("HHHH80sI", 3, 0x045E, 0x028E, 0x110, b"Microsoft X-Box 360 pad", 0))
    fcntl.ioctl(fd, CREATE)
    time.sleep(1)
    for f in nodes() - before:  # only what was made here, so that the browser of the test may read it
        os.chmod(f, 0o664)
    return fd


fd = plug()
event = lambda *e: os.write(fd, struct.pack("qqHHi", 0, 0, *e))
print("ready", flush=True)
for line in sys.stdin:
    what, *v = line.split()
    if what == "gone":
        fcntl.ioctl(fd, DESTROY)
        os.close(fd)
    elif what == "back":
        fd = plug()
    else:
        if what in KEYS:
            event(1, KEYS[what], int(v[0]))
        else:
            event(3, AXES[what][0], int(float(v[0]) * AXES[what][1]))
        event(0, 0, 0)
    print("ok", flush=True)
