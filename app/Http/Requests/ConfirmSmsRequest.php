<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ConfirmSmsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('update', $this->route('sms'));
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        $userId = $this->user()->id;

        return [
            'account_id' => ['required', 'string', Rule::exists('accounts', 'id')->where('user_id', $userId)],
            'items' => ['required', 'array', 'min:1', 'max:50'],
            'items.*.id' => ['nullable', 'string'],
            'items.*.description' => ['required', 'string', 'max:255'],
            'items.*.counterparty' => ['nullable', 'string', 'max:255'],
            'items.*.reference' => ['nullable', 'string', 'max:64'],
            'items.*.amount' => ['required', 'integer', 'min:1'],
            'items.*.date' => ['required', 'date', 'before_or_equal:today'],
            'items.*.category_id' => [
                'required',
                'string',
                Rule::exists('categories', 'id')->where('user_id', $userId),
            ],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'items.*.category_id.required' => __('Choose a category for every transaction.'),
            'items.*.category_id.exists' => __('Choose one of your categories.'),
        ];
    }
}
