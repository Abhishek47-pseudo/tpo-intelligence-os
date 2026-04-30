import jwt from 'jsonwebtoken';
import { supabasePublic } from '../config/supabase.js';

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password required.' });

    const { data, error } = await supabasePublic.auth.signInWithPassword({ email, password });
    if (error) return res.status(401).json({ error: error.message });

    const token = jwt.sign(
      { id: data.user.id, email: data.user.email, role: data.user.user_metadata?.role || 'tpo' },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );

    res.json({ token, user: { id: data.user.id, email: data.user.email } });
  } catch (err) {
    next(err);
  }
}

export async function getMe(req, res) {
  res.json({ user: req.user });
}
