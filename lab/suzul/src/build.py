#!/usr/bin/env python3
"""Builds lab/suzul/index.html from this folder: 00-head.html, every .js part in name order inside one
block of one <script>, then 99-tail.html. Run: python3 lab/suzul/src/build.py"""
import glob, os
d = os.path.dirname(os.path.abspath(__file__))
js = '\n'.join(open(f, encoding='utf-8').read().rstrip() for f in sorted(glob.glob(d + '/*.js')))
out = os.path.join(d, '..', 'index.html')
with open(out, 'w', encoding='utf-8') as f:
    f.write(open(d + '/00-head.html', encoding='utf-8').read() + '<script>\n{\n' + js + '\n}\n' + open(d + '/99-tail.html', encoding='utf-8').read())
print('index.html', os.path.getsize(out))
