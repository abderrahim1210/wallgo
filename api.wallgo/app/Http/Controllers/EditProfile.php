<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class EditProfile extends Controller
{
    public function edit(Request $request)
    {
        if (!Auth::check()) {
            return response()->json([
                'success' => false,
                'message' => 'You need to login first for upload a photo'
            ], 401);
        }

        $user = User::findOrFail(Auth::id());

        $imageRules = fn(?string $current, Request $request, string $field) => array_filter([
            'nullable',
            'url',
            $request->input($field) !== $current
                ? 'starts_with:https://res.cloudinary.com/dhysaozog/'
                : null,
        ]);

        $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'username' => ['sometimes', 'required', 'string', 'unique:users,username,' . $user->id],
            'email' => ['nullable', 'email'],
            'avatar_url' => $imageRules($user->avatar_url, $request, 'avatar_url'),
            'banner_url' => $imageRules($user->banner_url, $request, 'banner_url'),
        ]);

        $previousUrls = [
            'avatar_url' => $user->avatar_url,
            'banner_url' => $user->banner_url,
        ];

        $user->fill($request->only([
            'name',
            'username',
            'bio',
            'gender',
            'status',
            'phone',
            'location',
        ]));

        foreach (['avatar_url', 'banner_url'] as $field) {
            if ($request->filled($field)) {
                $user->$field = $request->input($field);
            }
        }

        $email = $request->input('email');
        if ($email && $email !== $user->email) {
            if (User::where('email', $email)->where('id', '!=', $user->id)->exists()) {
                return response()->json(['success' => false, 'message' => 'Email already exists']);
            }
            $user->email = $email;
        }

        if ($request->has('birth')) {
            $birth = $request->input('birth');
            $user->birth = in_array($birth, [null, '', 'null', '0000-00-00'], true) ? null : $birth;
        }

        if (!$user->isDirty()) {
            return response()->json(['success' => false, 'message' => 'No updated detected']);
        }

        $user->save();

        $cloudinary = new CloudinaryActions();
        foreach ($previousUrls as $field => $oldUrl) {
            if (
                $oldUrl &&
                $oldUrl !== $user->$field &&
                str_starts_with($oldUrl, 'https://res.cloudinary.com/dhysaozog/') &&
                !User::where('avatar_url', $oldUrl)->orWhere('banner_url', $oldUrl)->exists()
            ) {
                $cloudinary->destroy($oldUrl);
            }
        }

        return response()->json(['success' => true, 'message' => 'Updated profile successfully']);
    }
}
